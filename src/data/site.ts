import now from '../../public/working-on.json' with { type: 'json' };

/** All homepage copy lives here. The search index is built from it too. */

export const SITE = 'https://sandeshjung.com.np';

export const profile = {
  name: 'Sandesh Jung Kunwar',
  email: 'sandeshjkunwar@gmail.com',
  phone: '+977 984-9912870',
  phoneHref: 'tel:+9779849912870',
  location: 'Godawari, Lalitpur, Nepal',
  resume: '/Sandesh_Jung_Kunwar_Resume.pdf',
  tagline: 'AI/ML Engineer building intelligent systems — from model training to production interfaces.',
  github: 'https://github.com/sandeshjung',
  linkedin: 'https://www.linkedin.com/in/sandeshjung/',
  medium: 'https://medium.com/@sandeshjung',
};

/** What the chatbot says Sandesh is working on. Refreshed by scripts/update-working-on.ts. */
export const workingOn: string = now.text;

export const about = [
  'I\'m an AI/ML engineer based in Kathmandu, Nepal. I build AI systems end to end — LLM training and evaluation, retrieval-augmented generation, and agent orchestration — along with the production services and interfaces that carry them.',
  'I\'ve built and evaluated code generation agents, multi-agent workflows and RLHF-based model evaluations, and shipped products of my own, including a platform used by 300+ people.',
  'What interests me most is the gap between a model that works in a notebook and a system that works in production: retrieval quality, evaluation harnesses, guardrails, and the tooling agents actually run on.',
];

export const focus = [
  {
    title: 'AI Systems',
    text: 'LLM training, evaluation and RLHF-driven alignment work.',
  },
  {
    title: 'RAG & Agents',
    text: 'Retrieval pipelines, LangGraph workflows, multi-agent systems.',
  },
  {
    title: 'Production Web',
    text: 'React, FastAPI and the services that put models in front of people.',
  },
  {
    title: 'Applied Research',
    text: 'Transformer internals, tokenizers, speech & vision models.',
  },
];

export interface Job { id: string; role: string; company: string; meta: string; dates: string; points: string[] }

export const experience: Job[] = [
  {
    id: 'work-creatorkhoj',
    role: 'Co-founder',
    company: 'CreatorKhoj',
    meta: 'Kathmandu, Nepal',
    dates: 'Jan 2026 — Present',
    points: [
      'Co-founded an MVP platform connecting brands with content creators for campaign discovery and collaboration; designed the end-to-end system architecture including auth, campaign management and admin workflows.',
      'Worked closely with creators and brands to gather feedback and prioritize features.',
      'Onboarded 300+ content creators within the first month and facilitated early brand collaborations.',
    ],
  },
  {
    id: 'work-lazarus-studio',
    role: 'AI Engineer',
    company: 'Lazarus Studio',
    meta: 'Contract · Satdobato, Lalitpur',
    dates: 'Feb 2026 — Jun 2026',
    points: [
      'Designed and implemented AI agent orchestration for social-media automation using multi-agent workflows, tool calling, structured outputs and state management.',
      'Integrated LLM agents with external services and APIs to automate multi-step tasks, with workflow control and validation throughout.',
    ],
  },
  {
    id: 'work-invisible-technologies',
    role: 'Advanced AI Data Trainer',
    company: 'Invisible Technologies',
    meta: 'Full-Stack Developer · Remote, United States',
    dates: 'Mar 2024 — Feb 2026',
    points: [
      'Delivered prompt-engineered feedback and built targeted datasets and coding tasks to align LLM outputs with full-stack development standards, improving reasoning, code generation and agent performance.',
      'Developed Docker-based execution environments and evaluated AI-powered web development agents (Firebase Studio Prototyper, Jules) through structured coding tasks and human feedback.',
      'Maintained documentation for evolving project scopes and mentored new team members on evaluation techniques.',
    ],
  },
  {
    id: 'work-mindrift-toloka-ai',
    role: 'AI Annotator',
    company: 'Mindrift (Toloka AI)',
    meta: 'Remote · Freelance (Contract)',
    dates: 'Freelance',
    points: [
      'Evaluated LLM outputs using RLHF methodologies and comparative response ranking; assessed AI agent reasoning across multi-step workflows.',
      'Evaluated AI-generated images and videos for realism, consistency and motion quality.',
    ],
  },
  {
    id: 'work-bajra-technologies',
    role: 'Associate Software Engineer, AI',
    company: 'Bajra Technologies',
    meta: 'Kathmandu, Nepal',
    dates: 'Jan 2024 — Jul 2024',
    points: [
      'Built reports and API integrations within the Odoo ERP ecosystem for HRMS workflows; boosted an in-house speaker recognition model\'s accuracy from ~20% to ~86% on 2/3 subsets.',
      'Researched and developed Nepali LLM training and inference pipelines using PyTorch Lightning and Hugging Face, with custom tokenizers and large-scale scraped Nepali text data.',
      'Contributed to an agentic assessment platform using LangGraph; maintained production apps such as Lekhandas (App Store) and mentored new AI team members.',
    ],
  },
  {
    id: 'work-tech-beetle-technology',
    role: 'AI/ML Developer, NLP',
    company: 'Tech Beetle Technology',
    meta: 'Kathmandu, Nepal',
    dates: 'Jun 2023 — Dec 2023',
    points: [
      'Designed and implemented RAG pipelines, integrating vector retrieval, LLM inference and prompt engineering to improve chatbot accuracy.',
      'Collaborated with clients on LLM-powered chatbots, cutting customer service response time by 30%.',
    ],
  },
  {
    id: 'work-fusemachines',
    role: 'AI Fellowship',
    company: 'Fusemachines Pvt. Ltd',
    meta: 'Kathmandu, Nepal',
    dates: 'Jan 2023 — Jan 2024',
    points: [
      'Developed ML models for house price prediction using regression and feature engineering; explored satellite image-to-map conversion using GANs.',
      'Completed NLP and CV coursework, applied to an interactive conversational agent.',
    ],
  },
  {
    id: 'work-nic-asia',
    role: 'Data Science Intern',
    company: 'NIC Asia, Trade Tower',
    meta: 'Kathmandu, Nepal',
    dates: 'Jan 2023 — Mar 2023',
    points: [
      'Built an MVP to extract citizenship and driving license information from onboarding documents using neural network architectures.',
      'Conducted business analysis and solution design for banking AI initiatives.',
    ],
  },
];

export interface Project { id: string; title: string; href: string; description: string; stack: string[]; points: string[] }

export const projects: Project[] = [
  {
    id: 'project-ai-customer-operations',
    title: 'AI Customer Operations',
    href: 'https://github.com/sandeshjung/ai-customer-operations',
    description: 'An event-driven platform where two LangGraph agents monitor delayed orders and triage support tickets — investigating with tool calls, then either acting automatically or queueing the decision for human approval.',
    stack: ['FastAPI', 'LangGraph', 'Postgres', 'Redis Streams', 'Qdrant', 'Docker'],
    points: [
      'Hybrid BM25 + vector retrieval fused with reciprocal rank fusion',
      'Prompt-injection guardrails and human-in-the-loop approval',
      'OpenTelemetry tracing, cost accounting and an evaluation harness',
    ],
  },
  {
    id: 'project-reproduce-gpt-2',
    title: 'Reproduce GPT-2',
    href: 'https://github.com/sandeshjung/reproduce-GPT',
    description: 'Reimplemented Andrej Karpathy\'s educational GPT-2 architecture to understand transformer internals and autoregressive training.',
    stack: ['Transformers', 'PyTorch'],
    points: [],
  },
  {
    id: 'project-nepali-tokenizer',
    title: 'Nepali Tokenizer',
    href: 'https://github.com/sandeshjung/Tokenizer',
    description: 'Designed and trained custom tokenizers using large-scale Nepali text scraped from online newspapers.',
    stack: ['NLP', 'Nepali LLM'],
    points: [],
  },
  {
    id: 'project-grpo',
    title: 'GRPO',
    href: 'https://github.com/sandeshjung/nanoGRPO',
    description: 'A lightweight implementation of Group Relative Policy Optimization for efficient RL-based LLM fine-tuning.',
    stack: ['RLHF', 'Fine-tuning'],
    points: [],
  },
  {
    id: 'project-obstacle-detection-for-the-visually-impaired',
    title: 'Obstacle Detection for the Visually Impaired',
    href: 'https://github.com/sandeshjung',
    description: 'Led development of an IoT and computer-vision assistive system using transfer learning.',
    stack: ['Computer Vision', 'IoT'],
    points: [],
  },
  {
    id: 'project-machine-learning-foundation',
    title: 'Machine Learning Foundation',
    href: 'https://github.com/sandeshjung/machine-learning-foundation',
    description: 'A collection of ML notebooks covering mathematical foundations, algorithms and practical experiments.',
    stack: ['ML', 'Notebooks'],
    points: [],
  },
];

export const skills = [
  {
    title: 'AI & Machine Learning',
    items: ['LLMs', 'RAG', 'AI Agents', 'Prompt Engineering', 'NLP', 'Deep Learning', 'Machine Learning', 'Computer Vision', 'Speech Recognition', 'RLHF', 'LoRA', 'LangChain', 'LangGraph', 'Vector Databases'],
  },
  {
    title: 'Languages',
    items: ['Python', 'JavaScript', 'C', 'C++', 'SQL / PL·SQL', 'HTML', 'CSS', 'Shell Scripting'],
  },
  {
    title: 'Frameworks & Libraries',
    items: ['PyTorch', 'Hugging Face Transformers', 'FastAPI', 'React', 'Tailwind CSS'],
  },
  {
    title: 'Tools & Platforms',
    items: ['Git', 'Docker', 'Linux', 'macOS', 'AWS · EC2', 'AWS · S3', 'AWS · SageMaker', 'Selenium', 'BeautifulSoup', 'Odoo ERP'],
  },
];

export const education = [
  {
    degree: 'Bachelor of Engineering, Computer Engineering',
    school: 'Himalaya College of Engineering, Institute of Engineering · IOE Partial Scholarship',
    dates: '2018 — 2023',
  },
  {
    degree: 'Higher Secondary Education, Science',
    school: 'Kathmandu Model College, National Examination Board',
    dates: '2016 — 2018',
  },
  {
    degree: 'School Leaving Certificate',
    school: 'St. Xavier\'s School',
    dates: '2006 — 2016',
  },
];

export const faq = [
  {
    q: 'Who is Sandesh Jung Kunwar?',
    a: 'Sandesh Jung Kunwar is an AI/ML engineer based in Kathmandu, Nepal. He works across LLM training and evaluation, retrieval-augmented generation (RAG), AI agent orchestration, and the production systems that carry them, and is currently co-founder of CreatorKhoj.',
  },
  {
    q: 'What does an AI/ML engineer in Nepal do?',
    a: 'An AI/ML engineer builds and ships machine learning and AI systems end to end: training and evaluating models, building retrieval and agent pipelines, and integrating them into production applications. Sandesh has done this for LLM alignment, RAG chatbots, multi-agent workflows and full-stack products.',
  },
  {
    q: 'Where is Sandesh Jung Kunwar based?',
    a: 'He\'s based in Lalitpur, in the Kathmandu Valley, Nepal, and works remotely with teams internationally.',
  },
  {
    q: 'Is Sandesh Jung Kunwar available for AI/ML engineering roles?',
    a: 'Yes — he\'s open to AI/ML engineering opportunities, both remote and in Nepal. Reach him at sandeshjkunwar@gmail.com.',
  },
  {
    q: 'What technologies does he work with?',
    a: 'Python, PyTorch, Hugging Face Transformers, LangChain and LangGraph, FastAPI, React, and AWS — applied to LLMs, RAG pipelines, AI agents and production web applications.',
  },
];
