// src/lib/skill-engine.ts
export type RoleSuggestion = {
  title: string;
  score: number;
  matchedSkills: string[];
};

const SKILL_SYNONYMS: Record<string, RegExp> = {
  javascript: /\b(java\s*script|javascript|js)\b/i,
  typescript: /\b(type\s*script|typescript|ts)\b/i,
  react: /\b(react\.?js|reactjs|react)\b/i,
  nextjs: /\b(next\.?js|nextjs)\b/i,
  vue: /\b(vue\.?js|vuejs|vue)\b/i,
  angular: /\bangular\b/i,
  node: /\b(node\.?js|nodejs|node)\b/i,
  express: /\bexpress\.?js?\b/i,
  python: /\bpython\b/i,
  django: /\bdjango\b/i,
  flask: /\bflask\b/i,
  java: /\bjava(?!script)\b/i,
  spring: /\bspring( boot)?\b/i,
  csharp: /\b(c#|csharp)\b/i,
  dotnet: /\b\.?net( core)?\b/i,
  php: /\bphp\b/i,
  laravel: /\blaravel\b/i,
  go: /\bgolang?\b/i,
  ruby: /\bruby\b/i,
  rails: /\brails\b/i,
  html: /\bhtml5?\b/i,
  css: /\bcss3?\b/i,
  tailwind: /\btailwind(css)?\b/i,
  sass: /\bs[ac]ss\b/i,
  bootstrap: /\bbootstrap\b/i,
  sql: /\bsql\b/i,
  mysql: /\bmy\s*sql\b/i,
  postgres: /\b(postgres(sql)?|postgres)\b/i,
  mongodb: /\bmongo(db)?\b/i,
  graphql: /\bgraph\s*q(l)?\b/i,
  rest: /\brest(ful)?\b/i,
  aws: /\bamazon web services|aws\b/i,
  azure: /\bazure\b/i,
  gcp: /\bgoogle cloud|gcp\b/i,
  docker: /\bdocker\b/i,
  kubernetes: /\bk8s|kubernetes\b/i,
  microservices: /\bmicro\s*services?\b/i,
  testing: /\b(jest|mocha|chai|rtl|cypress|pytest|junit|testing)\b/i,
  devops: /\bdev\s*ops\b/i,
  ml: /\b(machine learning|ml)\b/i,
  dataanalysis: /\b(data\s*analysis|power bi|tableau)\b/i,
  uiux: /\b(ui\/?ux|user interface|user experience|figma|adobe xd)\b/i,
};

type Role = {
  title: string;
  required: (keyof typeof SKILL_SYNONYMS)[];
  niceToHave?: (keyof typeof SKILL_SYNONYMS)[];
};

const ROLE_LIBRARY: Role[] = [
  {
    title: "Frontend Developer",
    required: ["javascript", "html", "css"],
    niceToHave: ["react", "typescript", "tailwind", "vue", "angular", "testing"],
  },
  {
    title: "React Frontend Developer",
    required: ["javascript", "react", "html", "css"],
    niceToHave: ["typescript", "nextjs", "tailwind", "testing"],
  },
  {
    title: "Full-Stack (Node/React) Developer",
    required: ["javascript", "react", "node"],
    niceToHave: ["express", "mongodb", "postgres", "graphql", "docker"],
  },
  {
    title: "Backend (Node.js) Developer",
    required: ["javascript", "node"],
    niceToHave: ["express", "mongodb", "postgres", "docker", "microservices"],
  },
  {
    title: "Python Backend Developer",
    required: ["python"],
    niceToHave: ["django", "flask", "postgres", "docker"],
  },
  {
    title: "Java Backend Developer",
    required: ["java"],
    niceToHave: ["spring", "postgres", "docker", "microservices"],
  },
  {
    title: "DevOps Engineer",
    required: ["docker"],
    niceToHave: ["kubernetes", "aws", "azure", "gcp", "devops"],
  },
  {
    title: "Data Analyst",
    required: ["dataanalysis", "sql"],
    niceToHave: ["python"],
  },
  {
    title: "UI/UX Designer",
    required: ["uiux"],
    niceToHave: ["html", "css", "javascript"],
  },
  {
    title: "ML Engineer",
    required: ["python", "ml"],
    niceToHave: ["aws", "gcp", "docker"],
  },
];

export function extractSkills(text: string): string[] {
  const found: string[] = [];
  for (const [key, rx] of Object.entries(SKILL_SYNONYMS)) {
    if (rx.test(text)) found.push(key);
  }
  return found;
}

export function suggestRoles(text: string): RoleSuggestion[] {
  const skills = new Set(extractSkills(text));
  const scored: RoleSuggestion[] = ROLE_LIBRARY.map((role) => {
    const matchedRequired = role.required.filter((r) => skills.has(r));
    const matchedNice = (role.niceToHave || []).filter((r) => skills.has(r));
    const score = matchedRequired.length * 3 + matchedNice.length * 1;
    return {
      title: role.title,
      score,
      matchedSkills: [...matchedRequired, ...matchedNice],
    };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, Math.max(2, Math.min(4, scored.length)));
}
