// CV content. Edit this file only; /cv/ and /cv.pdf are generated from it.
// Dates: "YYYY-MM" (or "YYYY-MM-DD"), "present" for ongoing roles.
// Anything not yet confirmed starts with "TODO" and renders as a visible placeholder.
// Validated by src/data/cv.schema.ts (build fails on a bad entry, see tests/cv.test.ts).

export const cv = {
  name: 'Wojciech Żydecki',
  headline: 'Cloud and IoT expert, Co-Founder of Global Storm',
  location: 'Warsaw, Poland', // city level only: never an address, zip code or birth date
  summary:
    'Cloud and IoT expert with three years in the field and more than seven years of professional experience in banking, industrial, telecom and protocol work. ' +
    'Co-Founder of Global Storm, the company behind HurricaneOS, a fully operated edge OS for x86 and ARM fleets, and Neritic AI. HurricaneOS has run in the engine room of the sail training ship STS Kapitan Głowacki since June 2026. ' +
    'AWS Certified AI Practitioner, and AWS Certified Solutions Architect – Associate (expired 2025). Sails as 2nd Officer on the tall ship STS Fryderyk Chopin.',
  // Public contact is these links only: no email or phone on the site or in the PDF.
  links: [
    { label: 'GitHub', url: 'https://github.com/FliesWithWind' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/wojciech-zydecki/' },
  ],
  // Selected project work, not tied to one employer. From the owner's PDF CV (Nov 2026); RCS and Dynamic Encoding Ladders are under their roles.
  projects: [
    'Industrial IoT hardware and solution design',
    'IoT data collection solution for public transport',
    'Cloud resource management and monitoring',
    'Architecture of a feature stack and integration platform for banking',
    'API-first approach for applications and service infrastructure',
    'Android banking app development',
    'PCI DSS landing zone design and development',
    'Cost optimization of AWS infrastructure',
    'Serverless Excel cloud document processing',
    'API development for a catering application',
  ],
  experience: [
    {
      role: 'Co-Founder',
      org: 'Global Storm',
      start: '2023-11',
      end: 'present',
      points: [
        'Cloud solutions and protocols.',
        'Product: HurricaneOS, a fully operated edge OS for x86 and ARM fleets.',
        'Runs the company hands-on.',
        "[Neritic AI](https://neritic.ai): machine-health monitoring that learns each machine's normal from its own data and flags drift early (live on STS Kapitan Głowacki: CAN, vibration, NMEA).",
        'Designed the first company hardware, the GSE-1.0 edge box, in CAD and 3D printing (Dec 2023).',
        'Handled the Global Storm trademark registration end to end (Dec 2024).',
        'Speaker on IoT and AWS IoT Greengrass at AWS User Group Warsaw (Feb 2025), AWS Summit Poland (May 2025) and AWS User Group Lublin (Oct 2025).',
        'Live demo of AI anomaly detection at sea with PwC Polska at AWS Community Day Poland (Sep 2026).',
      ],
    },
    { role: 'Solutions Architect', org: 'Transition Technologies PSC', start: '2023-01', end: '2023-11', points: [] },
    { role: 'Senior Consultant', org: 'Deloitte', start: '2022-09', end: '2022-12', points: [] },
    { role: 'Cloud Developer', org: 'Deloitte', start: '2021-05', end: '2022-09', points: [] },
    {
      role: 'Junior Developer',
      org: 'Samsung Electronics Polska',
      start: '2019-06',
      end: '2021-04',
      points: ['Android development and protocols, including RCS.'],
    },
    {
      role: 'Student',
      org: 'Fraunhofer-Gesellschaft',
      start: '2018-02',
      end: '2018-05',
      points: ['Developed a solution for finding Dynamic Encoding Ladders for various video files.'],
    },
    {
      role: 'Software Engineering Intern',
      org: 'Whirlpool Corporation EMEA',
      start: '2017-03',
      end: '2017-09',
      points: ['Software engineering, stability, debugging and testing.'],
    },
    {
      role: 'Intern',
      org: 'Machine Learning Laboratory, Kyungpook National University',
      start: '2015-04',
      end: '2015-05',
      points: [
        'Android application development with the Google Voice Recognition API.',
        'Recognised song titles from lyrics.',
        'Led a student group.',
      ],
    },
  ],
  // Sailing, newest first. The 2nd Officer start date is not given yet: "TODO" keeps it out of the public build.
  sailing: [
    { role: '2nd Officer', org: 'STS Fryderyk Chopin', start: 'TODO: start date', end: 'present', points: [] },
    {
      role: 'Liaison Officer',
      org: 'Baltic Sail',
      start: '2023-07',
      end: '2023-07',
      points: ['Liaison officer for the tall ship Loth Lorien in Gdańsk.'],
    },
    {
      role: 'Volunteer Teacher',
      org: 'Blue School at STS Fryderyk Chopin',
      start: '2018-09',
      end: '2019-02',
      points: [
        'Taught Maths, IT and Physics to middle and high school students.',
        'Sail training on board; 9,850 nautical miles sailed, from Belgium across the Atlantic to the Caribbean.',
        'Route and photos: [Five Months on a Tall Ship](https://wojtek.cloud/blue-school-voyage/).',
      ],
    },
  ],
  volunteering: [
    {
      role: 'Staff member, local foundation quarter',
      org: 'Fundacja Wielka Orkiestra Świątecznej Pomocy',
      start: '2012-01',
      end: 'present',
      points: ['Preparing the fundraising day.', 'Counting the raised funds.'],
    },
  ],
  certifications: [
    { name: 'AWS Certified AI Practitioner', issuer: 'AWS', date: '2026-11', credential: 'e59d3fdcb6f9407db102dcd4388958c8' },
    {
      name: 'Yacht Deck Rating Certificate',
      issuer: 'Maritime Office in Szczecin',
      date: '2025-06',
      credential: 'UMS-Y1801-184272-2/2025',
    },
    { name: 'Associate Cloud Engineer', issuer: 'Google Cloud', date: '2023-12', credential: '89056854' },
    { name: 'AWS Certified Solutions Architect – Associate (expired 2025)', issuer: 'AWS', date: '2022-06', credential: '3P1BZ2MDFE4EQQ3F' },
    { name: 'AWS Certified Cloud Practitioner', issuer: 'AWS', date: '2021-09', credential: 'FDQQC7QLEJREQBCB' },
  ],
  publications: [
    {
      title: 'StegIbiza: Steganography in Club Music Implemented in Python',
      date: '2017-05-22',
      venue: 'arXiv', // the export has no publisher; named from the arxiv.org link
      url: 'https://arxiv.org/abs/1705.07788',
    },
  ],
  education: [
    {
      school: 'Politechnika Warszawska',
      degree: 'Postgraduate programme, 3D Academy: 3D Design and Printing',
      start: '2024-10',
      end: '2025-06',
    },
    { school: 'Technische Universität Berlin', degree: 'Master of Science', start: '2017', end: '2018' },
    { school: 'Warsaw University of Technology', degree: "Master's Degree", start: '2016', end: '2017' },
    { school: 'Warsaw University of Technology', degree: "Bachelor's Degree", start: '2012', end: '2016' },
    { school: 'Kyungpook National University', degree: "Bachelor's Degree, KEUDOS Double Degree Program", start: '2014', end: '2015' },
    { school: 'Universidad de Las Palmas de Gran Canaria', degree: 'Erasmus exchange programme', start: '2013', end: '2014' },
  ],
  languages: [
    { name: 'Polish', level: 'Native or bilingual proficiency' },
    { name: 'English', level: 'Full professional proficiency' },
    { name: 'Spanish', level: 'Limited working proficiency' },
    { name: 'German', level: 'Elementary proficiency' },
    { name: 'Russian', level: 'Elementary proficiency' },
  ],
  // Grouped for reading; every skill appears once.
  skills: [
    {
      group: 'Cloud and IoT',
      items: ['Amazon Web Services (AWS)', 'AWS IoT Greengrass', 'Internet of Things', 'Cloud Landing Zone', 'Infrastructure as Code and automation', 'Digital Transformation', 'Linux', 'System Administration'],
    },
    { group: 'Software', items: ['Python', 'Java', 'C++', 'Android Development', 'Flutter', 'Dart', 'HTML5', 'CSS', 'Product Engineering'] },
    { group: 'Hardware design', items: ['CAD', 'Solidworks', 'Fusion', '3D Printing'] },
    { group: 'At sea', items: ['Navigation', 'Navigational Watch'] },
    { group: 'Leading', items: ['Project Management', 'Strategic Planning', 'Management', 'Leadership', 'Research', 'Public Relations'] },
  ],
};
