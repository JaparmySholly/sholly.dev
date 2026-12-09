import { prisma } from '../config/database';
import { generateSlug } from '../utils/sanitize';

export interface StrideThreat {
  category: string;
  threat: string;
  mitigation: string;
}

export interface PortfolioProjectDTO {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  imageUrl: string | null;
  tags: string[];
  link: string;
  github: string;
  architecture: string;
  strideThreats: StrideThreat[];
  highlights: string[];
  featured: boolean;
  sortOrder?: number;
}

// Verified static fallback matching Japarmy Sholly's real projects
export const FALLBACK_PROJECTS: PortfolioProjectDTO[] = [
  {
    id: 'malware-detection',
    slug: 'malware-detection',
    title: 'AI Malware Detection System',
    category: 'AI Security',
    description:
      'Advanced machine learning-based malware scanner with real-time threat analysis and binary behaviour heuristics.',
    imageUrl: null,
    tags: ['Python', 'ML', 'Cybersecurity', 'FastAPI'],
    link: 'https://github.com/JaparmySholly',
    github: 'https://github.com/JaparmySholly',
    architecture:
      'A localized client agent collects file indicators and system call logs, sending them to a central ML pipeline (built in Python/FastAPI) that classifies static features (PE header structures, entropy, import tables) and dynamic sequences in an isolated Docker sandbox.',
    strideThreats: [
      {
        category: 'Tampering',
        threat:
          'Malicious actors altering the local signature database or model weights to bypass detection.',
        mitigation:
          'All model weights and threat signature indices are hashed (SHA256) and verified before runtime. Updates are signed with asymmetric keys.',
      },
      {
        category: 'Denial of Service',
        threat:
          'Attackers submitting infinite large files or loops to freeze classification servers.',
        mitigation:
          'Implemented Redis-backed rate-limiting (Token Bucket) on classification endpoints and configured container execution time-limits.',
      },
      {
        category: 'Information Disclosure',
        threat:
          'Vulnerability scanner reports revealing sensitive system configurations or internal paths.',
        mitigation:
          'All threat reports are sanitized, stripping specific username directories and host variables before log storage.',
      },
    ],
    highlights: [
      'Developed feature extraction script parsing 50+ PE header variables & assembly instruction statistics.',
      'Achieved a 97.4% classification accuracy rating using an ensemble Random Forest classifier.',
      'Designed containerized micro-analyzers running dynamically to isolate file execution risks.',
    ],
    featured: true,
  },
  {
    id: 'phishing-detection',
    slug: 'phishing-detection',
    title: 'Phishing Detection Platform',
    category: 'Application Security',
    description:
      'Real-time email analysis engine with link parsing, header verification, and threat intelligence checks.',
    imageUrl: null,
    tags: ['React', 'Node.js', 'Security', 'APIs'],
    link: 'https://github.com/JaparmySholly',
    github: 'https://github.com/JaparmySholly',
    architecture:
      'Ingests email feeds using secure SMTP listeners and IMAP protocols. Parses header signatures, analyzes email body keywords for social engineering indicators, and cross-references link URLs with active threat intel blocklists (APWG & URLhaus). Outputs insights to a web console.',
    strideThreats: [
      {
        category: 'Spoofing',
        threat:
          'Attackers spoofing corporate domains or trusted identities to bypass local classification rules.',
        mitigation:
          'Enforced rigorous SPF, DKIM, and DMARC alignments checking. Domains failing validation are flagged immediately as untrusted.',
      },
      {
        category: 'Information Disclosure',
        threat:
          'Parsed confidential emails leaking customer data stored inside analytics pipelines.',
        mitigation:
          'Enforced column-level AES-GCM database encryption for all stored message bodies and restricted backend audit scopes.',
      },
      {
        category: 'Repudiation',
        threat:
          'Analysts deleting or altering threat classifications to hide user negligence.',
        mitigation:
          'System logs are pushed directly to an immutable log buffer, preventing modifications by single users.',
      },
    ],
    highlights: [
      'Built custom Node.js parser processing heavy MIME messages with high throughput.',
      'Implemented typosquatting heuristic checks using Levenshtein distance calculations.',
      'Designed responsive dashboard mapping visual analytics of incoming attacks by origin IP.',
    ],
    featured: true,
  },
  {
    id: 'soc-dashboard',
    slug: 'soc-dashboard',
    title: 'IoT Threat Response Platform (SOC)',
    category: 'Network Security & DFIR',
    description:
      'Prototype security operations center (SOC) for monitoring, investigating, and automatically isolating IoT botnets.',
    imageUrl: null,
    tags: ['Python', 'Network Security', 'DFIR', 'WebSockets'],
    link: 'https://github.com/JaparmySholly',
    github: 'https://github.com/JaparmySholly',
    architecture:
      'Monitors subnet traffic at the router layer using lightweight network taps. Feeds packet lengths, TCP flags, and protocol frequencies into a local anomaly filter. Automatically invokes iptables firewall isolation rules if traffic signatures match Mirai or Gafgyt botnets.',
    strideThreats: [
      {
        category: 'Elevation of Privilege',
        threat:
          'Intruders exploiting a vulnerability in the daemon to gain root access on the network router.',
        mitigation:
          'Telemetry collection agent is decoupled from execution and runs as a minimal unprivileged user inside a restricted Linux chroot.',
      },
      {
        category: 'Denial of Service',
        threat:
          'DDoS attacks saturating the detection engine queues to prevent active alerts from reaching the analyst.',
        mitigation:
          'Configured high-performance ring buffers (PF_RING) allowing rapid dropping of spoofed packets at the hardware layer.',
      },
      {
        category: 'Spoofing',
        threat:
          'Rogue endpoints broadcasting mock alerts to force key corporate assets offline.',
        mitigation:
          'Telemetry messages require HMAC signatures matching shared keys unique to each monitored physical switch port.',
      },
    ],
    highlights: [
      'Developed telemetry capture scripts analyzing raw TCP/UDP packet distributions.',
      'Created incident response playbooks isolating infected subnets within 1.2 seconds of detection.',
      'Constructed a real-time WebSocket communication pipeline showing live traffic flows on maps.',
    ],
    featured: true,
  },
];

function mapProjectRow(row: {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  imageUrl: string | null;
  tags: unknown;
  link: string;
  github: string;
  architecture: string;
  strideThreats: unknown;
  highlights: unknown;
  featured: boolean;
  sortOrder: number;
}): PortfolioProjectDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    category: row.category,
    description: row.description,
    imageUrl: row.imageUrl,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    link: row.link,
    github: row.github,
    architecture: row.architecture,
    strideThreats: Array.isArray(row.strideThreats)
      ? (row.strideThreats as unknown as StrideThreat[])
      : [],
    highlights: Array.isArray(row.highlights) ? (row.highlights as string[]) : [],
    featured: row.featured,
    sortOrder: row.sortOrder,
  };
}

export async function listPortfolioProjects(): Promise<PortfolioProjectDTO[]> {
  try {
    const rows = await prisma.project.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    if (rows.length === 0) return FALLBACK_PROJECTS;
    return rows.map(mapProjectRow);
  } catch {
    return FALLBACK_PROJECTS;
  }
}

export async function listProjectsAdmin(
  db: typeof prisma = prisma
): Promise<PortfolioProjectDTO[]> {
  const rows = await db.project.findMany({
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  return rows.map(mapProjectRow);
}

export async function createProjectAdmin(
  input: {
    title: string;
    slug?: string;
    category?: string;
    description: string;
    imageUrl?: string | null;
    tags: string[];
    link: string;
    github: string;
    architecture: string;
    strideThreats?: StrideThreat[];
    highlights?: string[];
    featured?: boolean;
    sortOrder?: number;
  },
  db: typeof prisma = prisma
): Promise<PortfolioProjectDTO> {
  const slug =
    (input.slug ? generateSlug(input.slug) : generateSlug(input.title)) || `project-${Date.now()}`;
  const created = await db.project.create({
    data: {
      title: input.title,
      slug,
      category: input.category || 'Cybersecurity',
      description: input.description,
      imageUrl: input.imageUrl ? input.imageUrl : null,
      tags: input.tags,
      link: input.link,
      github: input.github,
      architecture: input.architecture,
      strideThreats: (input.strideThreats || []) as unknown as object,
      highlights: input.highlights || [],
      featured: input.featured ?? true,
      sortOrder: input.sortOrder ?? 0,
    },
  });
  return mapProjectRow(created);
}

export async function updateProjectAdmin(
  id: string,
  input: Partial<{
    title: string;
    slug: string;
    category: string;
    description: string;
    imageUrl: string | null;
    tags: string[];
    link: string;
    github: string;
    architecture: string;
    strideThreats: StrideThreat[];
    highlights: string[];
    featured: boolean;
    sortOrder: number;
  }>,
  db: typeof prisma = prisma
): Promise<PortfolioProjectDTO | null> {
  const existing = await db.project.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await db.project.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: generateSlug(input.slug) } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl || null } : {}),
      ...(input.tags !== undefined ? { tags: input.tags } : {}),
      ...(input.link !== undefined ? { link: input.link } : {}),
      ...(input.github !== undefined ? { github: input.github } : {}),
      ...(input.architecture !== undefined ? { architecture: input.architecture } : {}),
      ...(input.strideThreats !== undefined
        ? { strideThreats: input.strideThreats as unknown as object }
        : {}),
      ...(input.highlights !== undefined ? { highlights: input.highlights } : {}),
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
  return mapProjectRow(updated);
}

export async function deleteProjectAdmin(
  id: string,
  db: typeof prisma = prisma
): Promise<boolean> {
  try {
    await db.project.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}
