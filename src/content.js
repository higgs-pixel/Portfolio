// Everything here comes from the resume. Edit this file to update the site.

export const person = {
  name: 'Victor Edwin',
  fullName: 'Victor Edwin I',
  roles: ['Deep Learning Developer', 'Full-Stack AI Application Developer', 'Graphic Designer'],
  location: 'Hosur, Krishnagiri, Tamil Nadu, India',
  email: 'victoredwiniit24-28@ksrce.ac.in',
  phone: '+91 9345496652',
  linkedin: 'linkedin.com/in/victor-edwin',
  github: 'github.com/higgs-pixel',
  resume: '/Victor-Edwin-Resume.pdf',
};

export const summary =
  'Information Technology student and aspiring Deep Learning & AI Application Developer with hands-on experience in Python, CNNs, computer vision, and deep learning model development. Experienced in developing AI-powered applications, building full-stack web applications, and deploying projects. Strong problem-solving, leadership, and communication skills, with a passion for transforming AI concepts into scalable, practical, real-world solutions.';

// The order and item counts also define the layers of the network in scene/shapes.js.
export const skills = [
  { name: 'Languages', items: ['Java', 'Python', 'C', 'JavaScript', 'Fortran (basics)'] },
  { name: 'Frontend', items: ['React.js', 'Tailwind CSS'] },
  { name: 'Backend', items: ['Express.js', 'REST API', 'Node.js'] },
  { name: 'Databases', items: ['MySQL', 'MongoDB (Compass & Atlas)', 'Firebase'] },
  {
    name: 'Developer tools',
    items: ['Git', 'GitHub', 'Postman', 'Antigravity', 'Cursor', 'Stitch', 'Figma', 'VS Code', 'Vercel', 'Canva'],
  },
  { name: 'Libraries', items: ['TensorFlow', 'OpenCV', 'Matplotlib', 'Seaborn', 'Pickle', 'Scikit-learn'] },
];

export const internship = {
  company: 'COSMOS AI',
  role: 'AI Model Developer & Full-Stack Developer Intern',
  points: [
    "Contributed to the development and maintenance of the company's official website by working on backend services, resolving API-related issues, and building responsive frontend components.",
    'Worked on LLM prompt tuning and precision improvement while exploring and developing deep learning models for space-technology applications.',
  ],
};

export const projects = [
  {
    shape: 'papers',
    title: 'IEEE Conference Website',
    context: 'KSR College of Engineering',
    stack: ['React.js', 'Express.js', 'Next.js', 'Vite', 'MySQL'],
    points: [
      'Developed the official website for an IEEE conference, implementing a modern platform for paper submission, participant registration, and payment management.',
      'Built an administrative dashboard with analytics and submission-management features for organizers.',
    ],
  },
  {
    shape: 'qr',
    title: 'ASTHRA2k26 Symposium Website',
    context: 'KSR College of Engineering',
    stack: ['React.js', 'Express.js', 'Node.js', 'Vite', 'MongoDB Atlas', 'Cloudinary'],
    points: [
      'Designed a symposium registration platform featuring unique participant QR codes and a QR-scanning interface for attendance management.',
      'Built an analytics-driven admin dashboard supporting 500+ participants and handling registration/attendance data.',
    ],
  },
  {
    shape: 'weave',
    title: 'Grammora',
    context: 'Rural Women Entrepreneur Platform',
    stack: ['React.js', 'Express.js', 'Node.js', 'Vite', 'Firebase'],
    points: [
      'Developed a digital marketplace connecting rural women entrepreneurs with customers to showcase and sell products.',
      'Integrated multilingual support and AI-powered agents for product selling, market analysis, and business insights.',
    ],
  },
  {
    shape: 'leaf',
    title: 'Potato Leaf Disease Prediction',
    context: 'AI-based image classification',
    stack: ['HTML', 'CSS', 'JavaScript', 'Python', 'TensorFlow', 'Postman', 'GCP'],
    points: [
      'Trained a CNN-based disease classification model on 15,000+ images across three classes, achieving 97% accuracy via data augmentation.',
      'Deployed the model on GCP and validated inference performance through API testing using Postman.',
    ],
  },
  {
    shape: 'route',
    title: 'EmergX',
    context: 'Real-Time Ambulance Routing System (Prototype)',
    stack: ['React.js', 'Express.js', 'Node.js', 'Vite', 'WebSocket'],
    points: [
      'Built an IoT-based smart ambulance traffic-priority system with GPS tracking, ESP32 junction controllers, and real-time location monitoring to reduce emergency response delays.',
      'Designed a digital dashboard for real-time ambulance tracking, automated traffic-signal prioritization, route coordination, and hospital arrival alerts, with a SaaS-based deployment and business model.',
    ],
  },
];

export const education = [
  {
    school: 'K.S.R. College of Engineering',
    course: 'B.Tech, Information Technology',
    detail: 'Autonomous, current',
    score: '8.86 CGPA',
  },
  { school: "St. Joseph's Matric. Hr. Sec. School", course: 'HSC +2', detail: 'State Board, 2024', score: '82%' },
  { school: "St. Joseph's Matric. Hr. Sec. School", course: 'SSLC', detail: 'State Board, 2022', score: '90%' },
];

export const certifications = [
  'Astrophysics workshop, Indian Institute of Science and Research (IISC), Bangalore',
  'Preliminary-stage discovery credit for two asteroids, IASC Campaign',
  '12th place, National-Level Hackathon, Alliance University, Bangalore',
  'Presented paper at IEEE Conference, University of Hyderabad',
];
