// Role categories, read from job titles. Each has its own landing page (/remote/<slug>) and search filter. A job can
// be in more than one ("Senior Backend Engineer" is both a software engineer and a backend developer job).

export type Role = { slug: string; label: string; plural: string; re: RegExp; not?: RegExp };

const NOT_ENGINEERING = /\b(sales|solutions?|pre-?sales|customer|support|field|account|recruit|success|marketing|partner)\b/i;

export const ROLES: Role[] = [
  { slug: "software-engineer", label: "Software Engineer", plural: "Software Engineer", re: /\b(software|swe|sde|backend|back[- ]end|frontend|front[- ]end|full[- ]?stack|web|mobile|ios|android|platform|application|systems?|embedded|firmware|game|blockchain|ruby|python|java|golang|go|rust|php|\.net|c\+\+|react|node(\.js)?|javascript|typescript|rails|django|elixir|scala|kotlin|swift)\s+(engineer|developer|programmer)\b|\b(developer|programmer|software engineer|software development engineer|member of technical staff|((senior|sr\.?|staff|principal|lead|founding)[\/ ])+engineer|forward[- ]deploy(ed)? engineer|design engineer|creative engineer|gtm engineer|growth engineer|performance engineer|production engineer|integration engineer|professional services engineer|(software|enterprise|quote-to-cash) architect|architect)\b/i, not: NOT_ENGINEERING },
  { slug: "frontend-developer", label: "Frontend Developer", plural: "Frontend Developer", re: /\b(front[- ]?end|ui engineer|react|angular|vue(\.js)?|javascript|typescript|web)\s+(engineer|developer)\b/i },
  { slug: "backend-developer", label: "Backend Developer", plural: "Backend Developer", re: /\b(back[- ]?end|api|server[- ]side|java|python|golang|go|ruby|rails|node(\.js)?|php|\.net|elixir|scala)\s+(engineer|developer)\b/i },
  { slug: "full-stack-developer", label: "Full Stack Developer", plural: "Full Stack Developer", re: /\bfull[- ]?stack\b/i },
  { slug: "mobile-developer", label: "Mobile Developer", plural: "Mobile Developer", re: /\b(mobile|ios|android|react native|flutter)\s+(engineer|developer)\b/i },
  { slug: "devops-engineer", label: "DevOps & SRE", plural: "DevOps & SRE", re: /\b(devops|dev ops|site reliability|sre|platform engineer|infrastructure engineer|cloud engineer|cloud architect|reliability engineer|devsecops|build engineer|release engineer)\b/i },
  { slug: "qa-engineer", label: "QA & Test Engineer", plural: "QA & Test Engineer", re: /\b(qa|quality assurance|quality engineer|test engineer|sdet|test automation|automation engineer|software tester|tester)\b/i },
  { slug: "security-engineer", label: "Security Engineer", plural: "Security", re: /\b(detection and response|security|cyber ?security|infosec|appsec|penetration|soc analyst|grc)\b/i, not: /\b(social security)\b/i },
  { slug: "data-engineer", label: "Data Engineer", plural: "Data Engineer", re: /\b(data engineer|analytics engineer|etl developer|data platform|data warehouse|big data)\b/i },
  { slug: "data-analyst", label: "Data Analyst", plural: "Data Analyst", re: /\b(insights|measurement science|(senior |sr\.? )?analyst|quality analyst|data analyst|analytics|business intelligence|bi (analyst|developer|engineer)|business analyst|reporting analyst|insights analyst|product analyst|marketing analyst|financial analyst|operations analyst|data analytics)\b/i },
  { slug: "data-scientist", label: "Data Scientist", plural: "Data Scientist", re: /\b(data scien(ce|tist)|statistician|quantitative|research scientist|decision scien)\w*/i },
  { slug: "machine-learning-engineer", label: "Machine Learning & AI", plural: "Machine Learning & AI", re: /\b(machine learning|ml engineer|mlops|ai engineer|ai researcher|deep learning|computer vision|nlp|llm|generative ai|applied scientist|ai\/ml|ml\/ai)\b/i },
  { slug: "engineering-manager", label: "Engineering Manager", plural: "Engineering Manager", re: /\b((manager|director|head|vp)\b[^,|]*,\s*[\w\s&-]*engineering|engineering manager|manager,? (software )?engineering|director,? (of )?engineering|head of engineering|vp,? (of )?engineering|cto|tech lead manager)\b/i },
  { slug: "product-manager", label: "Product Manager", plural: "Product Manager", re: /\b(product manager|product owner|product lead|head of product|director,? (of )?product|vp,? (of )?product|group product manager|technical product manager|product management)\b/i },
  { slug: "project-manager", label: "Project & Program Manager", plural: "Project Manager", re: /\b(project manager|program manager|programme manager|scrum master|delivery manager|project coordinator|pmo|implementation manager|technical program)\b/i },
  { slug: "designer", label: "Designer", plural: "Designer", re: /\b(product researcher|ux researcher|designer|ux|ui\/ux|user experience|user research(er)?|product design|graphic design|visual design|design lead|head of design|illustrator|motion design)\b/i },
  { slug: "customer-support", label: "Customer Support", plural: "Customer Support", re: /\b(resolutions? (associate|specialist)|customer advocacy|support engineering|customer support|support specialist|support agent|support representative|customer service|customer care|technical support|tech support|support engineer|support associate|help ?desk|service desk|customer experience|cx (specialist|agent|associate)|member support|client support|support analyst)\b/i },
  { slug: "customer-success", label: "Customer Success", plural: "Customer Success", re: /\b(consulting services|accounts? management|onboarding consultant|implementation|professional services|engagement (services|manager)|trial success|resident consultant|account management|key accounts?|strategic accounts?|customer success|client success|account manager|onboarding (specialist|manager)|implementation (specialist|consultant)|customer onboarding|renewals?)\b/i },
  { slug: "sales", label: "Sales", plural: "Sales", re: /\b(deal strategist|partner development|account director|business value|solutions (engineering|architecture|architects?)|customer engineer|value engineer|demo engineer|field engineer|technical success|observability architects?|partner (manager|specialist|lead)|partner management|alliances?( manager)?|account development|specialist seller|seller|mid[- ]market|regional vice president|channels?|gsi|go[- ]to[- ]market|gtm (strategist|lead)|sales|account executive|business development|bdr|sdr|ae\b|sales development|inside sales|partnerships?|channel manager|solutions? (engineer|consultant|architect)|pre-?sales|revenue|enterprise account)\b/i },
  { slug: "marketing", label: "Marketing", plural: "Marketing", re: /\b(campaigns|paid media|competitive intelligence|community|video production|art director|creative|campaign|martech|creative director|journey architect|narrative|discoverability|biddable|marketing|marketer|growth|seo|sem|demand gen(eration)?|brand|social media|community manager|lifecycle|email marketing|performance marketing|product marketing|communications|public relations|pr manager|events?)\b/i, not: /\b(growth engineer)\b/i },
  { slug: "writer", label: "Writing & Content", plural: "Writing & Content", re: /\b(writer|copywriter|content|editor|editorial|technical writer|documentation|journalist|proofreader)\b/i },
  { slug: "recruiter", label: "Recruiting & HR", plural: "Recruiting & HR", re: /\b(people process|people\b|employee relations|global mobility|immigration|learning programs|people safety|performance partner|executive business partner|enablement|recruit(er|ing|ment)?|talent acquisition|sourcer|people (operations|partner|ops)|human resources|hr (generalist|manager|business partner|specialist|coordinator)|hrbp|people team|total rewards|compensation analyst|benefits)\b/i },
  { slug: "finance", label: "Finance & Accounting", plural: "Finance & Accounting", re: /\b(credit and collections|collections|record to report|pricing|corporate development|risk management|accountant|accounting|finance|financial|controller|payroll|bookkeep\w*|tax|treasury|fp&a|audit(or)?|billing|accounts (payable|receivable)|cfo)\b/i },
  { slug: "operations", label: "Operations", plural: "Operations", re: /\b(deal desk|workforce planning|supply (planning|manager)|global supply|procure to pay|process owner|business risk|planning manager|ww planning|programs?( lead|, | -)|certification program|global expansion|operations|ops manager|bizops|business operations|revops|revenue operations|supply chain|logistics|procurement|office manager|chief of staff)\b/i },
  { slug: "legal", label: "Legal & Compliance", plural: "Legal & Compliance", re: /\b(risk (strategist|manager)|third party risk|fraud|government affairs|policy|licensing|contract management|trust (&|and) safety|certificate authority|counsel|attorney|lawyer|legal|paralegal|compliance|privacy|contracts? manager|regulatory)\b/i },
  { slug: "nurse", label: "Nurse", plural: "Nurse", re: /\b(nurse|nursing|rn|lpn|lvn|np|nurse practitioner|registered nurse|case manager rn|care manager)\b/i },
  { slug: "healthcare", label: "Healthcare", plural: "Healthcare", re: /\b(physician|doctor|md|therapist|psychiatrist|psychologist|counselor|clinician|clinical|pharmacist|medical|dietitian|social worker|lcsw|health coach|care coordinator|behavioral health|mental health|patient)\b/i },
  { slug: "it-support", label: "IT & Systems", plural: "IT & Systems", re: /\b(it geek|it (lead|director)|it (support|specialist|administrator|manager|analyst|technician|engineer)|systems administrator|sysadmin|desktop support|network (engineer|administrator)|salesforce administrator|netsuite|workday (analyst|consultant)|crm administrator|database administrator|dba)\b/i },
  { slug: "assistant", label: "Admin & Assistant", plural: "Admin & Assistant", re: /\b(executive assistant|administrative assistant|virtual assistant|admin assistant|office assistant|personal assistant|receptionist|data entry|coordinator)\b/i },
  { slug: "teacher", label: "Teaching & Education", plural: "Teaching & Education", re: /\b(training|teacher|tutor|instructor|curriculum|instructional design(er)?|educator|professor|lecturer|learning (and|&) development|trainer|coach)\b/i },
];

export const ROLE_BY_SLUG = new Map(ROLES.map((r) => [r.slug, r]));

export function rolesOf(title: string): string[] {
  return ROLES.filter((r) => r.re.test(title) && !(r.not && r.not.test(title))).map((r) => r.slug);
}

// ---- Levels ----

export const LEVELS = [
  { slug: "entry", label: "Entry level" },
  { slug: "mid", label: "Mid level" },
  { slug: "senior", label: "Senior" },
  { slug: "manager", label: "Manager & above" },
] as const;
export type Level = (typeof LEVELS)[number]["slug"];

const INTERN = /\bintern(ship)?s?\b|\bco-?op\b/i;
const MANAGER = /\b(manager|director|head of|vice president|vp|chief|cto|ceo|cfo|coo|cmo)\b/i;
const SENIOR = /\b(senior|sr\.?|staff|principal|lead|distinguished|fellow|architect)\b|\b(III|IV|V)\b|\blevel [3-9]\b/i;
const ENTRY =
  /\b(new ?grad(uate)?s?|graduate|entry[- ]level|junior|jr\.?|early[- ]career|university|campus|apprentice(ship)?|associate|trainee)\b|\b(engineer|developer|analyst|scientist|specialist|designer|consultant|technician|representative|agent)\s+(I|1)\b(?!\s*[I1])/i;

// How senior a job is, from its title (boards don't say it any other way). Internships count as entry level.
export function levelOf(title: string): Level {
  if (INTERN.test(title)) return "entry";
  if (MANAGER.test(title) && !/\b(account|case|community|social media|office|project|program|product)\s+manager\b/i.test(title)) return "manager";
  if (SENIOR.test(title)) return "senior";
  if (ENTRY.test(title)) return "entry";
  return "mid";
}
