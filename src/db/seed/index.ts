import "dotenv/config";
import { db, pool } from "../index.js";
import { organization } from "../schema/organization.js";
import { users } from "../schema/users.js";
import { customers } from "../schema/customers.js";
import { projects } from "../schema/projects.js";

async function main() {
  console.log("Seeding projects...");

  const [existingOrganization] = await db
    .select()
    .from(organization)
    .limit(1);
  const [manager] = await db.select().from(users).limit(1);

  if (!existingOrganization) {
    throw new Error(
      "No organization found. Create at least one organization before seeding projects."
    );
  }

  const [customer] = await db
    .insert(customers)
    .values({
      organizationId: existingOrganization.id,
      name: "Sample Customer",
      type: "company",
      contractType: "fixed",
    })
    .onConflictDoNothing()
    .returning();

  if (!customer) {
    throw new Error("The sample customer already exists. Remove it or re-run on a clean database.");
  }

  await db.insert(projects).values([
    {
      companyId: existingOrganization.id,
      customerId: customer.id,
      projectManagerId: manager?.id ?? null,
      name: "Website Redesign",
      code: "WEB-001",
      description: "Revamp the marketing website with the new brand identity.",
      status: "active",
      priority: "high",
      startDate: "2026-06-01",
      targetEndDate: "2026-09-30",
      budgetAmount: "45000.00",
      progressPercent: 35,
    },
    {
      companyId: existingOrganization.id,
      customerId: customer.id,
      projectManagerId: manager?.id ?? null,
      name: "Mobile App Launch",
      code: "MOB-002",
      description: "Ship v1 of the iOS and Android apps.",
      status: "active",
      priority: "critical",
      startDate: "2026-09-01",
      targetEndDate: "2027-01-15",
      budgetAmount: "120000.00",
      progressPercent: 0,
    },
    {
      companyId: existingOrganization.id,
      customerId: customer.id,
      projectManagerId: manager?.id ?? null,
      name: "Internal Tooling Cleanup",
      code: "OPS-003",
      description: "Consolidate internal scripts and dashboards.",
      status: "paused",
      priority: "low",
      startDate: "2026-03-01",
      targetEndDate: "2026-05-01",
      budgetAmount: "8000.00",
      progressPercent: 60,
    },
  ]);

  console.log("Seed complete: 3 sample projects created.");
  await pool.end();
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});