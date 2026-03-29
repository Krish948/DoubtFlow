export const SUBJECT_CATEGORIES = {
  'School Subjects': [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'English',
    'History',
  ],
  'Engineering': [
    'Electrical Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electronics and Communication',
    'Information Technology',
  ],
  'Computer Science & IT': [
    'Programming',
    'Data Structures and Algorithms',
    'Operating Systems',
    'Database Systems',
    'Computer Networks',
    'Software Engineering',
  ],
  'Emerging Technologies': [
    'AI and Machine Learning',
    'Data Science',
    'Cybersecurity',
    'Cloud Computing',
    'DevOps',
  ],
  'Graduate Studies': [
    'MBA and Management',
    'Economics',
    'Statistics',
    'Research Methodology',
    'Thesis and Dissertation',
    'Graduate Studies',
  ],
  'Placement & Development': [
    'Placement Preparation',
    'Aptitude and Reasoning',
  ],
  'Staff & Administration': [
    'Staff Coordination',
    'Administrative and Operations',
    'Mentoring and Advising',
    'Laboratory and Workshop',
  ],
} as const;

export const SUBJECTS = Object.values(SUBJECT_CATEGORIES).flat() as const;

export const SUBJECT_FILTER_OPTIONS = ['All', ...SUBJECTS] as const;

export const getAllSubjects = () => {
  return Object.values(SUBJECT_CATEGORIES).flat();
};

export const getSubjectsByCategory = () => {
  return SUBJECT_CATEGORIES;
};
