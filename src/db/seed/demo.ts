/**
 * Demo seed: a realistic workspace to see how the app looks with real use.
 *
 *   npm run db:seed:demo
 *   SEED_OWNER_EMAIL=you@example.com npm run db:seed:demo   # also adds your account as owner
 *
 * Safe to run again: it deletes the previous demo workspace and demo people
 * first (only the "crewlobby-demo" workspace and @demo.crewlobby.test emails),
 * and never touches other workspaces. Development only.
 */
import "dotenv/config";
import { and, eq, inArray, like } from "drizzle-orm";

import { auth } from "../../lib/auth.js";
import { db, pool } from "../index.js";
import { customers } from "../schema/customers.js";
import { member, organization, teams } from "../schema/organization.js";
import { profiles } from "../schema/profile.js";
import { projectLinks, projectMembers, projects } from "../schema/projects.js";
import { teamMembers } from "../schema/team-relations.js";
import { users } from "../schema/users.js";

const DEMO_SLUG = "crewlobby-demo";
const DEMO_DOMAIN = "demo.crewlobby.test";
const DEMO_PASSWORD = "CrewLobby-Demo-2026";

if (process.env.NODE_ENV === "production") {
  throw new Error("The demo seed must not run in production.");
}

type Person = {
  key: string;
  name: string;
  role: "owner" | "admin" | "manager" | "user";
  jobTitle: string;
  photo: string;
  location: string;
  timezone: string;
  skills: string[];
  about: string;
};

const photo = (gender: "men" | "women", n: number) =>
  `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;

const people: Person[] = [
  { key: "marina", name: "Marina Costa", role: "owner", jobTitle: "Head of Delivery", photo: photo("women", 44), location: "Recife, PE", timezone: "America/Recife", skills: ["Delivery", "Scrum", "Client relations"], about: "Leads delivery and keeps clients and squads aligned." },
  { key: "rafael", name: "Rafael Mendes", role: "admin", jobTitle: "Engineering Manager", photo: photo("men", 32), location: "São Paulo, SP", timezone: "America/Sao_Paulo", skills: ["Node.js", "Architecture", "Hiring"], about: "Runs engineering and the platform roadmap." },
  { key: "juliana", name: "Juliana Ribeiro", role: "admin", jobTitle: "Operations Lead", photo: photo("women", 68), location: "Belo Horizonte, MG", timezone: "America/Sao_Paulo", skills: ["Finance", "Contracts"], about: "Handles contracts, budgets and the people side." },
  { key: "pedro", name: "Pedro Almeida", role: "manager", jobTitle: "Project Manager", photo: photo("men", 75), location: "Recife, PE", timezone: "America/Recife", skills: ["Planning", "Jira", "Stakeholders"], about: "Keeps public-sector projects on schedule." },
  { key: "camila", name: "Camila Duarte", role: "manager", jobTitle: "Product Manager", photo: photo("women", 21), location: "Florianópolis, SC", timezone: "America/Sao_Paulo", skills: ["Discovery", "Roadmaps", "Analytics"], about: "Turns customer problems into product bets." },
  { key: "lucas", name: "Lucas Ferreira", role: "manager", jobTitle: "Tech Lead", photo: photo("men", 12), location: "Porto Alegre, RS", timezone: "America/Sao_Paulo", skills: ["React", "TypeScript", "Postgres"], about: "Tech lead for web projects." },
  { key: "beatriz", name: "Beatriz Santos", role: "user", jobTitle: "Senior Frontend Engineer", photo: photo("women", 33), location: "Recife, PE", timezone: "America/Recife", skills: ["React", "Next.js", "Accessibility"], about: "Builds fast, accessible interfaces." },
  { key: "thiago", name: "Thiago Oliveira", role: "user", jobTitle: "Backend Engineer", photo: photo("men", 46), location: "Curitiba, PR", timezone: "America/Sao_Paulo", skills: ["Node.js", "Drizzle", "AWS"], about: "APIs, data and integrations." },
  { key: "larissa", name: "Larissa Gomes", role: "user", jobTitle: "Product Designer", photo: photo("women", 90), location: "Salvador, BA", timezone: "America/Bahia", skills: ["Figma", "Design systems", "Research"], about: "Designs flows people understand on the first try." },
  { key: "gabriel", name: "Gabriel Rocha", role: "user", jobTitle: "Mobile Engineer", photo: photo("men", 85), location: "Fortaleza, CE", timezone: "America/Fortaleza", skills: ["React Native", "iOS", "Android"], about: "Ships the mobile apps." },
  { key: "fernanda", name: "Fernanda Lima", role: "user", jobTitle: "QA Engineer", photo: photo("women", 57), location: "Recife, PE", timezone: "America/Recife", skills: ["Playwright", "Test plans"], about: "Finds bugs before customers do." },
  { key: "andre", name: "André Barbosa", role: "user", jobTitle: "Account Executive", photo: photo("men", 64), location: "Rio de Janeiro, RJ", timezone: "America/Sao_Paulo", skills: ["Sales", "Proposals"], about: "Brings in new customers and renewals." },
  { key: "sofia", name: "Sofia Martins", role: "user", jobTitle: "Data Analyst", photo: photo("women", 12), location: "Campinas, SP", timezone: "America/Sao_Paulo", skills: ["SQL", "Metabase", "Python"], about: "Dashboards and numbers for every project." },
  { key: "joao", name: "João Pereira", role: "user", jobTitle: "Junior Developer", photo: "", location: "Recife, PE", timezone: "America/Recife", skills: ["JavaScript"], about: "Joined this year, learning fast." },
];

const emailOf = (key: string) => `${key}@${DEMO_DOMAIN}`;
const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

async function cleanup() {
  const [old] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(eq(organization.slug, DEMO_SLUG));

  if (old) {
    // Projects first: they point at customers with RESTRICT.
    await db.delete(projects).where(eq(projects.companyId, old.id));
    await db.delete(organization).where(eq(organization.id, old.id));
  }

  await db.delete(users).where(like(users.email, `%@${DEMO_DOMAIN}`));
}

async function createPeople() {
  const ids: Record<string, string> = {};

  for (const person of people) {
    const result = await auth.api.signUpEmail({
      body: { name: person.name, email: emailOf(person.key), password: DEMO_PASSWORD },
    });
    ids[person.key] = result.user.id;

    if (person.photo) {
      await db.update(users).set({ image: person.photo }).where(eq(users.id, result.user.id));
    }

    await db.insert(profiles).values({
      userId: result.user.id,
      photoUrl: person.photo || null,
      location: person.location,
      timezone: person.timezone,
      about: person.about,
      skills: person.skills,
      linkedin: `https://www.linkedin.com/in/${person.key}-demo`,
    });
  }

  return ids;
}

async function main() {
  console.log("Seeding the demo workspace...");
  await cleanup();

  const ids = await createPeople();

  const [org] = await db
    .insert(organization)
    .values({
      name: "CrewLobby Demo",
      slug: DEMO_SLUG,
      addressLine1: "Rua da Aurora, 295",
      city: "Recife",
      state: "PE",
      country: "Brazil",
      zip: "50050-000",
      employeeCount: people.length,
      sector: "Software development",
    })
    .returning();

  const memberRows = await db
    .insert(member)
    .values(
      people.map((person, index) => ({
        organizationId: org.id,
        userId: ids[person.key],
        role: person.role,
        jobTitle: person.jobTitle,
        workEmail: emailOf(person.key),
        startDate: daysFromNow(-900 + index * 60),
      })),
    )
    .returning();

  // Everyone reports to the owner, except the owner.
  const ownerMember = memberRows.find((row) => row.userId === ids.marina)!;
  await db
    .update(member)
    .set({ managerId: ownerMember.id })
    .where(
      and(
        eq(member.organizationId, org.id),
        inArray(
          member.userId,
          people.filter((person) => person.key !== "marina").map((person) => ids[person.key]),
        ),
      ),
    );

  // Optionally add a real account (yours) as owner of the demo workspace.
  const ownerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  if (ownerEmail) {
    const [me] = await db.select().from(users).where(eq(users.email, ownerEmail));
    if (me) {
      await db.insert(member).values({ organizationId: org.id, userId: me.id, role: "owner" });
      console.log(`Added ${ownerEmail} as owner of the demo workspace.`);
    } else {
      console.warn(`SEED_OWNER_EMAIL ${ownerEmail} not found; skipped.`);
    }
  }

  // ---- Teams
  const teamDefs = [
    { name: "Squad Cidadão", description: "Public-sector portals and services.", people: ["pedro", "beatriz", "thiago", "fernanda"] },
    { name: "Squad Mobile", description: "Native and React Native apps.", people: ["lucas", "gabriel", "larissa"] },
    { name: "Platform", description: "Shared infrastructure, APIs and data.", people: ["rafael", "thiago", "sofia"] },
    { name: "Design", description: "Product design and research.", people: ["larissa", "camila"] },
  ];

  const teamIds: Record<string, string> = {};
  for (const def of teamDefs) {
    const [team] = await db
      .insert(teams)
      .values({ organizationId: org.id, name: def.name, description: def.description })
      .returning();
    teamIds[def.name] = team.id;
    await db.insert(teamMembers).values(def.people.map((key) => ({ teamId: team.id, userId: ids[key] })));
  }

  // ---- Customers
  const customerDefs = [
    { name: "Prefeitura do Recife", type: "government", contractType: "retainer", industry: "government", city: "Recife", state: "PE", timezone: "America/Recife", website: "https://www.recife.pe.gov.br", contact: ["Helena Vasconcelos", "Secretária de Inovação"] },
    { name: "Mercado Bom Preço", type: "company", contractType: "fixed", industry: "logistics", city: "Salvador", state: "BA", timezone: "America/Bahia", website: "https://example.com/bompreco", contact: ["Roberto Nunes", "Diretor de TI"] },
    { name: "Universidade Atlântica", type: "company", contractType: "hourly", industry: "education", city: "Porto Alegre", state: "RS", timezone: "America/Sao_Paulo", website: "https://example.com/atlantica", contact: ["Profa. Clara Moura", "Pró-reitora"] },
    { name: "Metalúrgica Forte", type: "company", contractType: "fixed", industry: "manufacturing", city: "Joinville", state: "SC", timezone: "America/Sao_Paulo", website: "https://example.com/forte", contact: ["Marcos Teixeira", "Gerente de operações"] },
    { name: "Clínica Vida+", type: "company", contractType: "retainer", industry: "other", city: "Fortaleza", state: "CE", timezone: "America/Fortaleza", website: "https://example.com/vidamais", contact: ["Dra. Paula Freitas", "Diretora"] },
    { name: "Governo do Estado de PE", type: "government", contractType: "fixed", industry: "government", city: "Recife", state: "PE", timezone: "America/Recife", website: "https://www.pe.gov.br", contact: ["Sérgio Cavalcanti", "Coordenador de TI"] },
    { name: "Ana Paula Consultoria", type: "individual", contractType: "hourly", industry: "other", city: "São Paulo", state: "SP", timezone: "America/Sao_Paulo", website: "https://example.com/anapaula", contact: ["Ana Paula Reis", "Consultora"] },
    { name: "CrewLobby Interno", type: "internal", contractType: "other", industry: "other", city: "Recife", state: "PE", timezone: "America/Recife", website: "https://crewlobby.com.br", contact: ["Marina Costa", "Head of Delivery"] },
    { name: "Transportes Rápido Sul", type: "company", contractType: "hourly", industry: "logistics", city: "Curitiba", state: "PR", timezone: "America/Sao_Paulo", website: "https://example.com/rapidosul", contact: ["Eduardo Kühn", "CEO"], inactive: true },
  ] as const;

  const customerIds: Record<string, string> = {};
  for (const def of customerDefs) {
    const slug = def.name.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "");
    const [row] = await db
      .insert(customers)
      .values({
        organizationId: org.id,
        name: def.name,
        type: def.type,
        status: "inactive" in def && def.inactive ? "inactive" : "active",
        contractType: def.contractType,
        industry: def.industry,
        description: `${def.name} is a ${def.type} customer based in ${def.city}.`,
        city: def.city,
        state: def.state,
        country: "Brazil",
        timezone: def.timezone,
        website: def.website,
        // Generated placeholder logo (abstract shapes), one per customer.
        logoUrl: `https://api.dicebear.com/9.x/shapes/png?seed=${slug}&size=160`,
        socialLinks: [
          { platform: "LinkedIn", url: `https://www.linkedin.com/company/${slug}` },
          { platform: "Instagram", url: `https://www.instagram.com/${slug}` },
        ],
        contacts: [
          { name: def.contact[0], role: def.contact[1], email: `contato@${slug}.example`, phone: "+55 81 99999-0000", isPrimary: true },
          { name: "Financeiro", role: "Billing", email: `financeiro@${slug}.example`, phone: null, isPrimary: false },
        ],
      })
      .returning();
    customerIds[def.name] = row.id;
  }

  // ---- Projects
  type ProjectDef = {
    name: string; code: string; customer: string; team?: string; summary: string; description: string;
    visibility: "public" | "private"; status: "active" | "paused" | "cancelled" | "completed";
    phase: "discovery" | "build" | "maintenance" | "support"; priority: "low" | "medium" | "high" | "critical";
    start: number; end: number; progress: number; budget?: number;
    members: [string, string][]; links: [string, string, "production" | "staging" | "repository" | "drive" | "docs" | "design" | "other"][];
  };

  const projectDefs: ProjectDef[] = [
    {
      name: "Portal do Cidadão", code: "REC-PORTAL", customer: "Prefeitura do Recife", team: "Squad Cidadão",
      summary: "Every city service in one place, from appointments to property tax.",
      description: "The **Portal do Cidadão** brings the city's services together.\n\n- Online appointments for 12 departments\n- Property tax (IPTU) second copy\n- Request tracking with notifications\n\nThis phase launches appointments for the first 3 departments.",
      visibility: "public", status: "active", phase: "build", priority: "high", start: -95, end: 85, progress: 42, budget: 185000,
      members: [["pedro", "project_manager"], ["lucas", "technical_architect"], ["beatriz", "contributor"], ["thiago", "contributor"], ["larissa", "designer"], ["fernanda", "qa"], ["andre", "sales"]],
      links: [["Live portal", "https://portal.recife.example", "production"], ["Staging", "https://hml.portal.recife.example", "staging"], ["Repository", "https://github.com/crewlobby-demo/portal-cidadao", "repository"], ["Figma prototype", "https://www.figma.com/file/portal-cidadao", "design"], ["Project folder", "https://drive.google.com/drive/folders/portal", "drive"]],
    },
    {
      name: "App de Agendamento", code: "REC-APP", customer: "Prefeitura do Recife", team: "Squad Mobile",
      summary: "Mobile app to book public services in two taps.",
      description: "Native app (React Native) on top of the portal API.\n\n1. Login with gov.br\n2. Book, reschedule or cancel\n3. Push reminders the day before",
      visibility: "public", status: "active", phase: "discovery", priority: "medium", start: -20, end: 140, progress: 12, budget: 92000,
      members: [["camila", "project_manager"], ["gabriel", "contributor"], ["larissa", "designer"], ["lucas", "technical_architect"]],
      links: [["Discovery notes", "https://docs.google.com/document/d/agendamento", "docs"], ["User flows", "https://www.figma.com/file/agendamento", "design"]],
    },
    {
      name: "E-commerce Bom Preço", code: "BP-SHOP", customer: "Mercado Bom Preço", team: "Platform",
      summary: "Online store with same-day delivery in Salvador.",
      description: "Headless store with stock synced from the stores' ERP every 5 minutes.",
      visibility: "private", status: "active", phase: "build", priority: "critical", start: -60, end: 30, progress: 71, budget: 240000,
      members: [["rafael", "project_manager"], ["thiago", "technical_architect"], ["sofia", "contributor"], ["fernanda", "qa"], ["andre", "sales"]],
      links: [["Store (staging)", "https://staging.bompreco.example", "staging"], ["Repository", "https://github.com/crewlobby-demo/bompreco-shop", "repository"], ["API docs", "https://docs.bompreco.example", "docs"]],
    },
    {
      name: "Sistema Acadêmico", code: "UA-SIS", customer: "Universidade Atlântica", team: "Platform",
      summary: "Enrollment, grades and transcripts for 18 thousand students.",
      description: "Replacing a 15-year-old system. Data migration runs every night in shadow mode.",
      visibility: "public", status: "paused", phase: "build", priority: "medium", start: -200, end: 20, progress: 55, budget: 310000,
      members: [["juliana", "project_manager"], ["rafael", "technical_architect"], ["sofia", "contributor"], ["joao", "contributor"]],
      links: [["Repository", "https://github.com/crewlobby-demo/sistema-academico", "repository"], ["Migration plan", "https://docs.google.com/document/d/migracao", "docs"]],
    },
    {
      name: "Painel de Produção", code: "MF-OPS", customer: "Metalúrgica Forte", team: "Platform",
      summary: "Real-time dashboard of the factory floor.",
      description: "Machine data every 10 seconds, alerts when a line stops.",
      visibility: "public", status: "completed", phase: "maintenance", priority: "low", start: -320, end: -40, progress: 100, budget: 120000,
      members: [["lucas", "project_manager"], ["sofia", "contributor"], ["thiago", "contributor"]],
      links: [["Dashboard", "https://ops.forte.example", "production"], ["Runbook", "https://docs.google.com/document/d/runbook", "docs"]],
    },
    {
      name: "Prontuário Digital", code: "VIDA-PEP", customer: "Clínica Vida+", team: "Squad Cidadão",
      summary: "Electronic health records with patient privacy by design.",
      description: "Sensitive data: access only for the project members. LGPD review every sprint.",
      visibility: "private", status: "active", phase: "build", priority: "high", start: -45, end: -5, progress: 80, budget: 150000,
      members: [["pedro", "project_manager"], ["beatriz", "contributor"], ["fernanda", "qa"], ["larissa", "designer"]],
      links: [["Staging", "https://hml.vidamais.example", "staging"], ["Repository", "https://github.com/crewlobby-demo/prontuario", "repository"]],
    },
    {
      name: "Portal de Transparência", code: "PE-TRANSP", customer: "Governo do Estado de PE", team: "Squad Cidadão",
      summary: "Public spending data, open and searchable.",
      description: "Open data in CSV and API, updated daily from the state's finance system.",
      visibility: "public", status: "active", phase: "support", priority: "medium", start: -400, end: 200, progress: 90, budget: 98000,
      members: [["pedro", "project_manager"], ["thiago", "contributor"], ["joao", "contributor"]],
      links: [["Live site", "https://transparencia.pe.example", "production"], ["Open data API", "https://api.transparencia.pe.example", "docs"]],
    },
    {
      name: "Site Institucional", code: "AP-SITE", customer: "Ana Paula Consultoria",
      summary: "Simple marketing site with a booking form.",
      description: "Five pages and a contact form. Content written by the customer.",
      visibility: "public", status: "completed", phase: "maintenance", priority: "low", start: -150, end: -100, progress: 100, budget: 12000,
      members: [["beatriz", "contributor"], ["larissa", "designer"]],
      links: [["Website", "https://anapaula.example", "production"]],
    },
    {
      name: "CrewLobby Design System", code: "INT-DS", customer: "CrewLobby Interno", team: "Design",
      summary: "Our shared components and visual language.",
      description: "Tokens, components and usage guidelines used by every squad.",
      visibility: "public", status: "active", phase: "build", priority: "medium", start: -30, end: 60, progress: 35,
      members: [["larissa", "project_manager"], ["camila", "contributor"], ["beatriz", "contributor"]],
      links: [["Figma library", "https://www.figma.com/file/crewlobby-ds", "design"], ["Storybook", "https://storybook.crewlobby.example", "docs"]],
    },
    {
      name: "Rastreamento de Frota", code: "RS-FROTA", customer: "Transportes Rápido Sul",
      summary: "GPS tracking for 300 trucks. Stopped by the customer.",
      description: "Cancelled after the discovery phase: the customer chose an off-the-shelf product.",
      visibility: "public", status: "cancelled", phase: "discovery", priority: "low", start: -260, end: -200, progress: 20, budget: 40000,
      members: [["camila", "project_manager"], ["andre", "sales"]],
      links: [["Discovery report", "https://docs.google.com/document/d/frota", "docs"]],
    },
  ];

  for (const def of projectDefs) {
    const closed = def.status === "completed" || def.status === "cancelled";
    const [project] = await db
      .insert(projects)
      .values({
        companyId: org.id,
        customerId: customerIds[def.customer],
        teamId: def.team ? teamIds[def.team] : null,
        name: def.name,
        code: def.code,
        summary: def.summary,
        description: def.description,
        visibility: def.visibility,
        status: def.status,
        phase: def.phase,
        priority: def.priority,
        startDate: daysFromNow(def.start),
        targetEndDate: daysFromNow(def.end),
        closeDate: closed ? daysFromNow(def.end + 3) : null,
        budgetAmount: def.budget ? def.budget.toFixed(2) : null,
        currencyCode: "BRL",
        progressPercent: def.progress,
      })
      .returning();

    await db
      .insert(projectMembers)
      .values(def.members.map(([key, role]) => ({ projectId: project.id, userId: ids[key], role })));

    await db.insert(projectLinks).values(
      def.links.map(([label, url, type]) => ({
        projectId: project.id,
        label,
        url,
        type,
        createdBy: ids[def.members[0][0]],
      })),
    );
  }

  console.log(
    `Done: ${people.length} people, ${teamDefs.length} teams, ${customerDefs.length} customers, ${projectDefs.length} projects.`,
  );
  console.log(`Log in as ${emailOf("marina")} (owner) or ${emailOf("beatriz")} (user), password: ${DEMO_PASSWORD}`);

  await pool.end();
  process.exit(0);
}

main().catch(async (error) => {
  console.error("Demo seed failed:", error);
  await pool.end();
  process.exit(1);
});
