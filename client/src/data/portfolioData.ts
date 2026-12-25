import type { ProjectItem } from '../types';

export const PROFILE = {
  fullName: 'Pamilerin Ajagbe',
  shortName: 'Pamilerin',
  roleHeadline: 'Cybersecurity Engineer & Software Developer',
  heroSubtitle:
    'Designing and developing secure, scalable software solutions across web, mobile, desktop and backend systems, alongside AI-powered threat detection.',
  aboutBio:
    "I'm Pamilerin Ajagbe, a First-Class Cybersecurity graduate and software engineer with over three years of experience in cybersecurity, digital forensics, threat hunting, and secure software engineering. I have mentored and supported more than 20 international undergraduate, Master's, and PhD students with academic research and projects. I also design and develop secure, scalable software solutions across web, mobile, desktop, and backend systems using modern technologies.",
  pgpFingerprint: '9F7A C03E 15D4 9110 B4A9 6B3D E99B F124 A0C5 38D1',
  pgpFingerprintLines: ['9F7A C03E 15D4 9110 B4A9', '6B3D E99B F124 A0C5 38D1'],
  resumePath: '/resume.pdf',
  pgpKeyPath: '/pgp-public-key.asc',
  email: 'japarmysholly@gmail.com',
  socials: [
    {
      label: 'GitHub',
      href: 'https://github.com/JaparmySholly',
    },
    {
      label: 'LinkedIn',
      href: 'https://linkedin.com/in/japarmysholly/',
    },
    {
      label: 'X (Twitter)',
      href: 'https://x.com/japarmysholly',
    },
  ],
};

export const HERO_ROLES = [
  'Cybersecurity Engineer',
  'Software Developer',
  'Security Researcher',
];

export const ABOUT_HIGHLIGHTS = [
  {
    title:
      'Designing and developing secure, scalable software solutions across web, mobile, desktop and backend systems using modern technologies.',
    href: '#projects',
  },
  {
    title: 'Engineer AI malware detection, DFIR automation & cloud security architectures.',
    href: '#services',
  },
];

export const ENGINEERING_HIGHLIGHTS = [
  {
    id: 'ai-malware',
    title: 'AI Malware Detection Engine',
    subtitle: 'Hybrid ML & Static/Dynamic Analysis',
    tags: ['AI Security', 'Cybersecurity'],
    metric: '97.5% Accuracy',
    summary:
      'Engineered a hybrid malware detection pipeline parsing 50+ PE header features and assembly instruction statistics inside isolated Docker micro-analyzers.',
  },
  {
    id: 'iot-soc',
    title: 'IoT Botnet Detection & Response (SOC)',
    subtitle: 'Behavioral Anomaly Monitoring & Automated Isolation',
    tags: ['DFIR', 'Network Security'],
    metric: '1.2s Isolation',
    summary:
      'Designed a router-layer network tap and incident response playbook detecting Mirai/Gafgyt anomalies and isolating compromised subnets automatically.',
  },
  {
    id: 'research-mentorship',
    title: 'Academic Research & Security Mentorship',
    subtitle: '20+ International Students Mentored • 50+ Papers Reviewed',
    tags: ['Research', 'Technical Writing'],
    metric: 'Top 1% TryHackMe',
    summary:
      'Guiding international research students across cybersecurity concepts, literature reviews, APA 7 referencing, and practical software engineering projects.',
  },
];

export const SKILL_CARDS = [
  {
    id: 'cybersecurity',
    title: 'Cybersecurity',
    description:
      'Threat hunting, DFIR, SOC operations, vulnerability assessment, and cloud security defense.',
    featured: true,
  },
  {
    id: 'development',
    title: 'Software Engineering',
    description:
      'Secure application development across web, mobile, desktop, and backend systems with React, TypeScript, Node.js, Python, and SQL.',
    featured: false,
  },
  {
    id: 'cloud',
    title: 'Cloud & Ops',
    description:
      'Secure infrastructure with AWS, Docker, Kubernetes, Linux administration, and Git workflows.',
    featured: false,
  },
  {
    id: 'research',
    title: 'AI & Research',
    description:
      'AI-powered threat detection, malware analysis, cyber threat intelligence, and technical writing.',
    featured: false,
  },
];

export const SERVICES = [
  {
    id: 'security-ops',
    title: 'Cybersecurity & Threat Hunting',
    featured: true,
    bullets: [
      'Threat hunting & SOC detection engineering',
      'Vulnerability assessment & STRIDE threat modeling',
      'Network & application security hardening',
    ],
  },
  {
    id: 'web-dev',
    title: 'Software & Application Engineering',
    featured: false,
    bullets: [
      'Web, mobile & desktop application development',
      'Backend engineering, REST APIs & systems integration',
      'MySQL & Prisma database architecture',
    ],
  },
  {
    id: 'dfir',
    title: 'DFIR & Malware Analysis',
    featured: false,
    bullets: [
      'Digital forensics & incident response automation',
      'Static & dynamic binary behavior analysis',
      'IoT botnet & network anomaly detection',
    ],
  },
  {
    id: 'cloud-ai',
    title: 'Cloud Security & AI Automation',
    featured: false,
    bullets: [
      'AI/ML-assisted threat classification pipelines',
      'Docker containerization & Linux security',
      'Security research & technical mentorship',
    ],
  },
];

export const COLLABORATION_OPTIONS = [
  'Academic Support',
  'Software Development',
  'Web Application Development',
  'Business Solutions',
  'Other',
] as const;

export const FALLBACK_PROJECTS: ProjectItem[] = [
  {
    id: 'malware-detection',
    slug: 'malware-detection',
    title: 'AI Malware Detection System',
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
  },
  {
    id: 'phishing-detection',
    slug: 'phishing-detection',
    title: 'Phishing Detection Platform',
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
  },
  {
    id: 'soc-dashboard',
    slug: 'soc-dashboard',
    title: 'IoT Threat Response Platform (SOC)',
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
  },
];
