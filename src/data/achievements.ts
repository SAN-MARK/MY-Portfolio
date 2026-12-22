export interface Achievement {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  date: string;
  badge: string;
  icon: string;
  stats: { label: string; value: string }[];
  tags: string[];
  link: string;
}

export const INNOVARA_ACHIEVEMENT: Achievement = {
  id: "innovara-2026-2nd-place",
  title: "INNOVARA'26 — 2nd Place",
  subtitle: "Startup Tech Pitch | Prince Shri Balaji Arts and Science College",
  description: "Won 2nd Place at the inter-collegiate Startup Tech Pitch. Competed against 3rd-year teams from multiple colleges with FindBack — a live full-stack lost & found network built in 4 days using Supabase, Gemini AI, and Next.js. Team: Trio Thunders (Sanjeev M, Babu K, Sheik Fareed Fahim).",
  date: "September 19, 2026",
  badge: "FEATURED RECOGNITION",
  icon: "🏆",
  stats: [
    { label: "Position", value: "2nd Place" },
    { label: "Category", value: "Startup Tech Pitch" },
    { label: "Team", value: "Trio Thunders" }
  ],
  tags: ["Startup Pitch", "Live MVP", "Supabase", "Gemini AI"],
  link: "https://findback-331036023954.asia-southeast1.run.app/"
};

export const OTHER_ACHIEVEMENTS = [
  {
    id: "tata_tysic",
    number: "01",
    badge: "TOP 40 / 50,000",
    title: "Tata TYSIC — Top 40 Finalist",
    host: "National Innovation Challenge • Rank 5 Momentum",
    description: "Selected among the Top 40 out of 50,000+ participants nationwide, backed by 8+ shipped apps, 3.7M AI tokens built, 5 internships, and 200K+ X reach.",
    date: "2026",
    link: "https://www.linkedin.com/in/sanjeeveditor2008/"
  },
  {
    id: "linkedin_community",
    number: "02",
    badge: "7.1K+ MILESTONE",
    title: "7.1K+ LinkedIn Network Milestone",
    host: "Top Student Voice & Tech Community",
    description: "Built an engaged professional network of 7.1K+ software engineers, founders, and tech recruiters actively reading and engaging with daily engineering dispatches.",
    date: "2026",
    link: "https://www.linkedin.com/in/sanjeeveditor2008/"
  },
  {
    id: "brain_code",
    number: "03",
    badge: "3RD PLACE",
    title: "Brain Code 2026 — Web Designing",
    host: "Prof. Dhanapalan College of Science & Management, Padur",
    description: "Secured 3rd position in the Web Designing tournament among inter-collegiate teams.",
    date: "21 January 2026",
    link: "https://drive.google.com/drive/folders/1EKwMpLZpJOSn6jwKefL8wYzjpnHLanHg?usp=drive_link"
  },
  {
    id: "coscian",
    number: "04",
    badge: "PARTICIPATION",
    title: "Technical Symposium — COSCIAN '26",
    host: "Department of Computer Science",
    description: "Participated in the inter-collegiate technical symposium hosted by Hindustan College of Arts & Science, engaging in competitive programming and web development challenges.",
    date: "March 2026",
    link: "https://drive.google.com/drive/folders/1EKwMpLZpJOSn6jwKefL8wYzjpnHLanHg?usp=drive_link"
  },
  {
    id: "python_ml",
    number: "05",
    badge: "5-DAY WORKSHOP",
    title: "Code to Cognition: Python & ML",
    host: "PERI College x Approtech R&D Solutions",
    description: "Intensive hands-on workshop on Python programming and Machine Learning fundamentals.",
    date: "24–28 March 2026",
    link: "https://drive.google.com/drive/folders/1EKwMpLZpJOSn6jwKefL8wYzjpnHLanHg?usp=drive_link"
  }
];
