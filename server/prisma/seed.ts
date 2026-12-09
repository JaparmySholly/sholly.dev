import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const verifiedProjects = [
  {
    slug: 'malware-detection',
    title: 'AI Malware Detection System',
    category: 'AI Security',
    description:
      'Advanced machine learning-based malware scanner with real-time threat analysis and binary behaviour heuristics.',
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
    sortOrder: 1,
  },
  {
    slug: 'phishing-detection',
    title: 'Phishing Detection Platform',
    category: 'Application Security',
    description:
      'Real-time email analysis engine with link parsing, header verification, and threat intelligence checks.',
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
    sortOrder: 2,
  },
  {
    slug: 'soc-dashboard',
    title: 'IoT Threat Response Platform (SOC)',
    category: 'Network Security & DFIR',
    description:
      'Prototype security operations center (SOC) for monitoring, investigating, and automatically isolating IoT botnets.',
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
    sortOrder: 3,
  },
];

async function main() {
  for (const project of verifiedProjects) {
    await prisma.project.upsert({
      where: { slug: project.slug },
      // Empty update guarantees re-running seed NEVER overwrites existing records
      update: {},
      create: project,
    });
  }
  console.log(`Ensured ${verifiedProjects.length} verified portfolio projects exist (non-destructive).`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
