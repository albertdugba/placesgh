import { z } from '@hono/zod-openapi';
import { categories, isInCategory } from '@placesgh/categories';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { COMMON_HELP, describe } from './params';

// Basic schools (KG, primary and JHS on one site) also count as kindergarten,
// primary and JHS, because that's what someone searching for those wants.
const SCHOOL_LEVELS = {
  creche: ['education.childcare'],
  kindergarten: ['education.school.kindergarten', 'education.school.basic'],
  primary: ['education.school.primary', 'education.school.basic'],
  jhs: ['education.school.jhs', 'education.school.basic'],
  basic: ['education.school.basic'],
  shs: ['education.school.shs'],
  tvet: ['education.tvet'],
  college_of_education: ['education.college.education'],
  nursing_college: ['education.college.nursing'],
  university: ['education.university', 'education.university.technical'],
  technical_university: ['education.university.technical'],
  tertiary: [
    'education.college',
    'education.college.education',
    'education.college.nursing',
    'education.university',
    'education.university.technical',
  ],
  training: ['education.training'],
} as const;

type SchoolLevel = keyof typeof SCHOOL_LEVELS;

const LEVEL_KEYS = Object.keys(SCHOOL_LEVELS) as [SchoolLevel, ...SchoolLevel[]];

const STUDENT_HOSTEL = 'education.hostel';

const TEACHING_PLACES = categories.map(({ id }) => id).filter((id) => isInCategory(id, 'education') && id !== STUDENT_HOSTEL);

export const schools = defineCollection({
  path: '/schools',
  tag: 'Schools',
  summary: 'Schools, from crèche to university',
  description: [
    'Crèches, kindergartens, primary, JHS, SHS, TVET institutes, colleges of education,',
    'nursing and midwifery colleges, universities, and music, language and vocational',
    'training centres.',
    '',
    '`level=primary` also includes basic schools (KG + primary + JHS on one site).',
    '`level=tertiary` covers every college and university.',
    'Student hostels have their own list, `/v1/student-hostels`.',
    '',
    COMMON_HELP,
  ].join('\n'),
  base: { categories: TEACHING_PLACES },
  example: EXAMPLES.schools,
  query: {
    level: z.enum(LEVEL_KEYS).optional().openapi({ description: 'School level', example: 'shs' }),
  },
  filters: (query) => (query.level ? { categories: SCHOOL_LEVELS[query.level] } : {}),
});

export const studentHostels = defineCollection({
  path: '/student-hostels',
  tag: 'Schools',
  summary: 'Student hostels and halls',
  description: describe(
    'Hostels and halls of residence, mostly for students near campuses. Where OpenStreetMap',
    'records them, `attributes` carry `internet_access` (and `internet_access:fee`),',
    '`air_conditioning`, `rooms`, `phone` and `wheelchair`. Prices and vacancies are not included.',
    '',
    'Hostels near the University of Ghana: `near=5.6505,-0.1862&radius=3000`.',
  ),
  base: { category: STUDENT_HOSTEL },
  example: EXAMPLES.studentHostels,
});
