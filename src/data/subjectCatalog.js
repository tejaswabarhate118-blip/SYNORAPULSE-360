import { DEPARTMENTS } from '../utils/departments';

export const ENGINEERING_YEARS = [
  'First Year',
  'Second Year',
  'Third Year',
  'Final Year',
];

export const ALL_SEMESTERS = [
  'Semester I',
  'Semester II',
  'Semester III',
  'Semester IV',
  'Semester V',
  'Semester VI',
  'Semester VII',
  'Semester VIII',
];

export const YEAR_TO_SEMESTERS = {
  'First Year': ['Semester I', 'Semester II'],
  'Second Year': ['Semester III', 'Semester IV'],
  'Third Year': ['Semester V', 'Semester VI'],
  'Final Year': ['Semester VII', 'Semester VIII'],
};

// Common First-Year engineering subjects across all five branches
const FIRST_YEAR_COMMON = {
  'First Year': {
    'Semester I': [
      'Engineering Mathematics – I',
      'Engineering Physics',
      'Basic Electrical Engineering',
      'Engineering Graphics',
      'Programming for Problem Solving',
      'Communication Skills',
    ],
    'Semester II': [
      'Engineering Mathematics – II',
      'Engineering Chemistry',
      'Basic Electronics Engineering',
      'Engineering Mechanics',
      'Data Structures Basics',
      'Environmental Science',
    ],
  },
};

export const SUBJECT_CATALOG = {
  [DEPARTMENTS[0]]: {
    ...FIRST_YEAR_COMMON,
    'Second Year': {
      'Semester III': [
        'Engineering Mathematics – III',
        'Discrete Mathematics',
        'Data Structures',
        'Digital Electronics & Logic Design',
        'Object-Oriented Programming',
      ],
      'Semester IV': [
        'Design & Analysis of Algorithms',
        'Operating Systems',
        'Database Management Systems (DBMS)',
        'Computer Architecture & Organization',
        'Probability & Statistics',
      ],
    },
    'Third Year': {
      'Semester V': [
        'Computer Networks',
        'Theory of Computation',
        'Software Engineering',
        'Web Technology',
        'Artificial Intelligence',
      ],
      'Semester VI': [
        'Compiler Design',
        'Machine Learning',
        'Cloud Computing',
        'Distributed Systems',
        'Information Security',
      ],
    },
    'Final Year': {
      'Semester VII': [
        'Deep Learning',
        'Big Data Analytics',
        'DevOps Engineering',
        'Blockchain Technology',
        'Project Phase – I',
      ],
      'Semester VIII': [
        'Natural Language Processing',
        'Edge Computing',
        'Software Project Management',
        'Cyber Forensics',
        'Major Project Phase – II',
      ],
    },
  },
  [DEPARTMENTS[1]]: {
    ...FIRST_YEAR_COMMON,
    'Second Year': {
      'Semester III': [
        'Engineering Mathematics – III',
        'Discrete Structures',
        'Data Structures & Algorithms',
        'Digital Systems',
        'Object-Oriented Programming',
      ],
      'Semester IV': [
        'Database Management Systems (DBMS)',
        'Operating Systems',
        'Computer Organization',
        'Processor Architecture',
        'Software Engineering',
      ],
    },
    'Third Year': {
      'Semester V': [
        'Computer Networks',
        'Web Application Development',
        'Human-Computer Interaction',
        'Data Mining & Warehousing',
        'Cybersecurity Fundamentals',
      ],
      'Semester VI': [
        'Cloud Computing & Virtualization',
        'Machine Learning',
        'Distributed Computing',
        'Mobile Application Development',
        'Information Retrieval',
      ],
    },
    'Final Year': {
      'Semester VII': [
        'DevOps & Site Reliability',
        'Blockchain & Web3',
        'Big Data Processing',
        'IT Service Management',
        'Project Phase – I',
      ],
      'Semester VIII': [
        'Network Security & Auditing',
        'IoT Systems & Applications',
        'Enterprise Architecture',
        'Green Computing',
        'Major Project Phase – II',
      ],
    },
  },
  [DEPARTMENTS[2]]: {
    ...FIRST_YEAR_COMMON,
    'Second Year': {
      'Semester III': [
        'Engineering Mathematics – III',
        'Linear Algebra & Probability',
        'Data Structures',
        'Python for Data Science',
        'Object-Oriented Programming',
      ],
      'Semester IV': [
        'Design & Analysis of Algorithms',
        'Database Management Systems (DBMS)',
        'Operating Systems',
        'Foundations of Artificial Intelligence',
        'Statistical Methods',
      ],
    },
    'Third Year': {
      'Semester V': [
        'Machine Learning',
        'Computer Networks',
        'Data Visualization & Analytics',
        'Optimization Techniques',
        'Software Engineering',
      ],
      'Semester VI': [
        'Deep Learning',
        'Natural Language Processing',
        'Computer Vision',
        'Reinforcement Learning',
        'MLOps & Model Deployment',
      ],
    },
    'Final Year': {
      'Semester VII': [
        'Generative AI & LLMs',
        'AI Ethics & Responsible AI',
        'Cloud AI Platforms',
        'Recommender Systems',
        'Project Phase – I',
      ],
      'Semester VIII': [
        'Autonomous Systems & Robotics',
        'Multimodal AI',
        'Time Series Forecasting',
        'Edge AI',
        'Major Project Phase – II',
      ],
    },
  },
  [DEPARTMENTS[3]]: {
    ...FIRST_YEAR_COMMON,
    'Second Year': {
      'Semester III': [
        'Engineering Mathematics – III',
        'Statistics & Probability Theory',
        'Data Structures',
        'Python Programming',
        'Discrete Mathematics',
      ],
      'Semester IV': [
        'Database Management Systems (DBMS)',
        'Design & Analysis of Algorithms',
        'Operating Systems',
        'Exploratory Data Analysis',
        'Fundamentals of AI',
      ],
    },
    'Third Year': {
      'Semester V': [
        'Machine Learning',
        'Data Warehousing & Mining',
        'Big Data Technologies',
        'Computer Networks',
        'Business Intelligence',
      ],
      'Semester VI': [
        'Deep Learning',
        'Natural Language Processing',
        'Data Governance & Privacy',
        'Cloud Data Engineering',
        'Time Series Analysis',
      ],
    },
    'Final Year': {
      'Semester VII': [
        'Generative AI for Data Science',
        'Streaming Data Analytics',
        'Decision Analytics',
        'Computer Vision',
        'Project Phase – I',
      ],
      'Semester VIII': [
        'Causal Inference',
        'AI Product Strategy',
        'Graph Analytics',
        'MLOps Pipelines',
        'Major Project Phase – II',
      ],
    },
  },
  [DEPARTMENTS[4]]: {
    ...FIRST_YEAR_COMMON,
    'Second Year': {
      'Semester III': [
        'Engineering Mathematics – III',
        'Electronic Devices & Circuits',
        'Digital Electronics',
        'Network Theory',
        'Signals & Systems',
      ],
      'Semester IV': [
        'Analog Circuits',
        'Microprocessors & Microcontrollers',
        'Control Systems',
        'Electromagnetic Fields',
        'Principles of Communication',
      ],
    },
    'Third Year': {
      'Semester V': [
        'Digital Signal Processing',
        'Analog & Digital Communication',
        'Embedded Systems',
        'Antennas & Wave Propagation',
        'VLSI Design Fundamentals',
      ],
      'Semester VI': [
        'Wireless & Mobile Communication',
        'Computer Networks',
        'Optical Fiber Communication',
        'Internet of Things (IoT)',
        'CMOS VLSI Design',
      ],
    },
    'Final Year': {
      'Semester VII': [
        'Microwave Engineering',
        'Satellite Communication',
        'Robotics & Automation',
        '5G & Next-Gen Networks',
        'Project Phase – I',
      ],
      'Semester VIII': [
        'Radar Engineering',
        'RF Circuit Design',
        'FPGA & SoC Verification',
        'Biomedical Signal Processing',
        'Major Project Phase – II',
      ],
    },
  },
};

export function getSubjectsForSelection(department, engineeringYear, semester) {
  return SUBJECT_CATALOG[department]?.[engineeringYear]?.[semester] || [];
}

export function getSemestersForYear(engineeringYear) {
  return YEAR_TO_SEMESTERS[engineeringYear] || ALL_SEMESTERS;
}
