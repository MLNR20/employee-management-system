// Creates 50 sample departments with two positions each (100 positions). Safe to run again: a department or
// position that already exists is left alone. Run from the server folder:
//   node scripts/seedSampleOrganization.js            (MONGO_URI comes from .env)
import mongoose from "mongoose";
import config from "../src/infrastructure/config/config.js";
import { DepartmentModel } from "../src/infrastructure/persistence/mongo/models/departmentModel.js";
import { PositionModel } from "../src/infrastructure/persistence/mongo/models/positionModel.js";

if (!config.dbConnection) {
  console.error("Set MONGO_URI to the database to seed.");
  process.exit(1);
}

// [name, code, description, positions]
const DEPARTMENTS = [
  ["Accounts Payable", "AP", "Supplier invoices and outgoing payments", ["Accounts Payable Clerk", "Accounts Payable Supervisor"]],
  ["Accounts Receivable", "AR", "Customer invoicing and collections", ["Billing Specialist", "Collections Officer"]],
  ["Treasury", "TRS", "Cash flow, banking and funding", ["Treasury Analyst", "Treasury Manager"]],
  ["Tax", "TAX", "Tax filing, compliance and planning", ["Tax Associate", "Tax Manager"]],
  ["Internal Audit", "IAU", "Independent review of controls and processes", ["Internal Auditor", "Audit Supervisor"]],
  ["Budget and Planning", "BP", "Budgets, forecasts and financial planning", ["Budget Analyst", "Planning Manager"]],
  ["Payroll", "PAY", "Salaries, deductions and pay records", ["Payroll Officer", "Payroll Supervisor"]],
  ["Compensation and Benefits", "CB", "Pay structures and employee benefits", ["Compensation Analyst", "Benefits Coordinator"]],
  ["Talent Acquisition", "TA", "Sourcing, interviewing and hiring", ["Recruiter", "Talent Sourcer"]],
  ["Learning and Development", "LND", "Training programs and career growth", ["Corporate Trainer", "Instructional Designer"]],
  ["Employee Relations", "ER", "Workplace concerns, engagement and discipline", ["Employee Relations Officer", "Engagement Specialist"]],
  ["Legal", "LEG", "Contracts and legal advice", ["Legal Counsel", "Paralegal"]],
  ["Compliance", "CMP", "Regulatory and policy compliance", ["Compliance Officer", "Compliance Analyst"]],
  ["Risk Management", "RSK", "Business risk assessment and mitigation", ["Risk Analyst", "Risk Manager"]],
  ["Procurement", "PRC", "Buying goods and services", ["Procurement Officer", "Buyer"]],
  ["Vendor Management", "VM", "Supplier relationships and performance", ["Vendor Coordinator", "Vendor Manager"]],
  ["Logistics", "LOG", "Shipping, delivery and transport", ["Logistics Coordinator", "Fleet Supervisor"]],
  ["Warehouse", "WHS", "Storage, picking and stock handling", ["Warehouse Associate", "Warehouse Supervisor"]],
  ["Inventory Control", "INV", "Stock levels and inventory accuracy", ["Inventory Analyst", "Stock Controller"]],
  ["Supply Chain", "SC", "End-to-end supply planning", ["Supply Chain Analyst", "Demand Planner"]],
  ["Production", "PRD", "Manufacturing and assembly", ["Production Operator", "Production Supervisor"]],
  ["Quality Assurance", "QA", "Quality standards and process checks", ["QA Analyst", "QA Lead"]],
  ["Quality Control", "QC", "Inspection and testing of output", ["Quality Inspector", "Laboratory Technician"]],
  ["Maintenance", "MNT", "Repair and upkeep of equipment", ["Maintenance Technician", "Maintenance Planner"]],
  ["Engineering", "ENG", "Technical design and process improvement", ["Mechanical Engineer", "Electrical Engineer"]],
  ["Research and Development", "RND", "New products and experiments", ["Research Scientist", "Development Engineer"]],
  ["Product Management", "PM", "Product direction and roadmap", ["Product Manager", "Product Owner"]],
  ["Product Design", "PD", "User research and interface design", ["Product Designer", "UX Researcher"]],
  ["Software Development", "DEV", "Building and maintaining applications", ["Software Engineer", "Front-End Developer"]],
  ["DevOps", "OPS", "Deployment, infrastructure and automation", ["DevOps Engineer", "Site Reliability Engineer"]],
  ["Cybersecurity", "SEC", "Protecting systems and data", ["Security Analyst", "Security Engineer"]],
  ["Data Analytics", "DA", "Reporting and business insight", ["Data Analyst", "Business Intelligence Developer"]],
  ["Data Engineering", "DE", "Data pipelines and databases", ["Data Engineer", "Database Administrator"]],
  ["Technical Support", "TS", "Help desk and technical troubleshooting", ["Help Desk Technician", "Technical Support Lead"]],
  ["Customer Service", "CS", "Answering customer questions and complaints", ["Customer Service Representative", "Call Center Supervisor"]],
  ["Customer Success", "CSX", "Onboarding and retaining customers", ["Customer Success Manager", "Onboarding Specialist"]],
  ["Sales", "SLS", "Selling products and services", ["Sales Representative", "Sales Manager"]],
  ["Business Development", "BD", "New markets and partnerships", ["Business Development Officer", "Partnerships Manager"]],
  ["Marketing", "MKT", "Campaigns and brand awareness", ["Marketing Specialist", "Marketing Manager"]],
  ["Digital Marketing", "DM", "Online advertising and social media", ["SEO Specialist", "Social Media Manager"]],
  ["Creative Services", "CRV", "Graphics, video and written content", ["Graphic Designer", "Content Writer"]],
  ["Public Relations", "PR", "Media and public communication", ["Public Relations Officer", "Media Relations Manager"]],
  ["Corporate Communications", "CC", "Company announcements and internal news", ["Communications Specialist", "Communications Manager"]],
  ["Facilities", "FAC", "Buildings, utilities and office upkeep", ["Facilities Coordinator", "Building Technician"]],
  ["Health and Safety", "HSE", "Workplace safety and incident prevention", ["Safety Officer", "Occupational Health Nurse"]],
  ["Physical Security", "PS", "Premises access and guarding", ["Security Guard", "Security Supervisor"]],
  ["Project Management Office", "PMO", "Project standards and delivery tracking", ["Project Coordinator", "Scrum Master"]],
  ["Strategy", "STR", "Long-term company direction", ["Strategy Analyst", "Strategy Director"]],
  ["Records Management", "REC", "Filing, archiving and records retention", ["Records Officer", "Document Controller"]],
  ["Executive Office", "EXO", "Company leadership and its support", ["Chief Executive Officer", "Chief of Staff"]],
];

try {
  await mongoose.connect(config.dbConnection);

  const created = { departments: 0, positions: 0 };
  for (const [name, code, description, positions] of DEPARTMENTS) {
    let department = await DepartmentModel.findOne({ name });
    if (!department) {
      if (await DepartmentModel.exists({ code })) {
        console.warn(`${name}: skipped, another department already has the code ${code}`);
        continue;
      }
      department = await DepartmentModel.create({ name, code, description });
      created.departments++;
    }
    for (const position of positions) {
      if (await PositionModel.exists({ departmentId: department._id, name: position })) continue;
      await PositionModel.create({ name: position, departmentId: department._id });
      created.positions++;
    }
  }

  const wanted = DEPARTMENTS.reduce((total, [, , , positions]) => total + positions.length, 0);
  console.log(`Departments: ${DEPARTMENTS.length} wanted, ${created.departments} created`);
  console.log(`Positions: ${wanted} wanted, ${created.positions} created`);
} finally {
  await mongoose.disconnect();
}
