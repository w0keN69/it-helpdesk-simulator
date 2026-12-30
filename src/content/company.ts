// Kopjeview Logistics is fictional. Every person, device, domain and address here is invented.
// Domains use the reserved `.example` TLD; public IPs use RFC 5737 documentation ranges.

export const COMPANY = {
  name: 'Kopjeview Logistics',
  domain: 'corp.kopjeview.example',
  mail: 'kopjeview.example',
  netbios: 'KOPJE',
}

export interface Employee {
  id: string
  name: string
  title: string
  dept: string
  site: string
  empNo: string
  device: string
  manager: string
  /** How they come across. Used for tone only. */
  manner: string
}

const e = (id: string, name: string, title: string, dept: string, site: string, empNo: string, device: string, manager: string, manner: string): Employee =>
  ({ id, name, title, dept, site, empNo, device, manager, manner })

export const EMPLOYEES: Employee[] = [
  e('nmokoena', 'Naledi Mokoena', 'Accounts Payable Clerk', 'Finance', 'Midrand HQ', '10412', 'FIN-LT-014', 'pvdmerwe', 'Polite and precise'),
  e('pvdmerwe', 'Pieter van der Merwe', 'Finance Manager', 'Finance', 'Midrand HQ', '10108', 'FIN-LT-002', 'agovender', 'Direct, short on time'),
  e('sdlamini', 'Sipho Dlamini', 'Dispatch Coordinator', 'Dispatch', 'Midrand HQ', '10533', 'DSP-DT-021', 'rjacobs', 'Busy, answers in bursts'),
  e('rjacobs', 'Rashida Jacobs', 'Operations Manager', 'Operations', 'Midrand HQ', '10077', 'OPS-LT-003', 'agovender', 'Calm, wants a time estimate'),
  e('kpillay', 'Kavitha Pillay', 'Sales Executive', 'Sales', 'Durban depot', '10621', 'SAL-LT-033', 'tbotha', 'Friendly, not technical'),
  e('tbotha', 'Thabo Botha', 'Sales Manager', 'Sales', 'Midrand HQ', '10144', 'SAL-LT-007', 'agovender', 'Impatient before meetings'),
  e('lnaidoo', 'Lerato Naidoo', 'HR Business Partner', 'HR', 'Midrand HQ', '10260', 'HR-LT-005', 'agovender', 'Careful about confidentiality'),
  e('jfourie', 'Johan Fourie', 'Warehouse Supervisor', 'Warehouse', 'Midrand HQ', '10388', 'WHS-DT-009', 'rjacobs', 'Practical, prefers a call'),
  e('zkhumalo', 'Zanele Khumalo', 'Marketing Specialist', 'Marketing', 'Cape Town office', '10702', 'MKT-LT-011', 'tbotha', 'Curious, likes to understand'),
  e('agovender', 'Anita Govender', 'Chief Operating Officer', 'Executive', 'Midrand HQ', '10003', 'EXE-LT-001', '', 'Brief and businesslike'),
  e('mndlovu', 'Mandla Ndlovu', 'Fleet Analyst', 'Operations', 'Remote', '10655', 'OPS-LT-018', 'rjacobs', 'Technically confident'),
  e('cadams', 'Chantel Adams', 'Payroll Administrator', 'HR', 'Midrand HQ', '10291', 'HR-LT-008', 'lnaidoo', 'Anxious near month end'),
  e('dsithole', 'David Sithole', 'Receiving Clerk', 'Warehouse', 'Durban depot', '10740', 'WHS-DT-015', 'jfourie', 'Quiet, gives short answers'),
  e('fpatel', 'Farhan Patel', 'Cloud Developer', 'IT Projects', 'Remote', '10590', 'ITP-LT-004', 'rjacobs', 'Technical, wants specifics'),
  e('bmalan', 'Bianca Malan', 'Executive Assistant', 'Executive', 'Midrand HQ', '10055', 'EXE-LT-004', 'agovender', 'Organised, protective of diaries'),
  e('gmahlangu', 'Grace Mahlangu', 'Receptionist', 'Operations', 'Midrand HQ', '10812', 'REC-DT-001', 'rjacobs', 'Warm and patient'),
]

export const employee = (id: string): Employee => {
  const found = EMPLOYEES.find((x) => x.id === id)
  if (!found) throw new Error(`Unknown employee: ${id}`)
  return found
}
