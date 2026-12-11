export const nameOfOrganization = "Girls Who Math";

export const logo = "https://scontent-lax3-1.cdninstagram.com/v/t51.2885-19/90315510_632445340655601_2849640664080056320_n.jpg?stp=dst-jpg_s150x150_tt6&_nc_cat=109&ccb=7-5&_nc_sid=f7ccc5&efg=eyJ2ZW5jb2RlX3RhZyI6InByb2ZpbGVfcGljLnd3dy41MTIuQzMifQ%3D%3D&_nc_ohc=j6eIp54v0wYQ7kNvwHIUAxW&_nc_oc=AdqrKV6VRHU_1gBNPu9ttbNTgOMoPBKoLp8NvD3O3Sgylmb2-NwqPFt4fRHQqrerKgU&_nc_zt=24&_nc_ht=scontent-lax3-1.cdninstagram.com&_nc_ss=7b689&oh=00_AQK41_nMqNZrvuOnaN3LTt83qN1A5XQHwdfKYN27o0oxUA&oe=6AADFB9E";

export interface VolunteerInformation {
  email: string;
  firstName: string;
  lastName: string;
  birthdate: string;
  subjects: string[];
  roles: string[];
  createdAt: string;
}

export const classes = [
            "Math",
            "Computer Science",
            "AMC 8",
            "AMC 10",
            "Java",
            "Python",
            "Algebra 1",
            "Geometry",
            "Algebra 2 / Pre-Calculus",
            "Chemistry",
            "Introduction to Biology",
            "Physics"
            ];

export const personalInformation = [
        "email",
        "firstName",
        "lastName",
        "birthdate",
];

const milestones = [
    "hours",
    "anniversaries",
    "shifts",
]

export const organizationName = "Girls Who Math";

export const organizationMission = `
Girls Who Math — Inspiring the Next Generation of STEM Leaders

“Science is not a boy’s game, it’s not a girl’s game. It’s everyone’s game. It’s about where we are and where we’re going.”
— Nichelle Nichols, Former NASA Ambassador and Actress

Our Mission

At Girls Who Math, we believe that STEM should be fun, approachable, and accessible to everyone. Our mission is to break down economic and social barriers that prevent young women and gender minorities from pursuing opportunities in science, technology, engineering, and mathematics.

We work to create an inclusive environment where students of all backgrounds can explore their interests, build confidence, and envision themselves as future leaders in STEM.

What We Do

To support our mission, we provide:

Free one-on-one tutoring to help students strengthen their STEM skills
Small-group STEM classes that encourage collaboration and curiosity
Educational resources and mentorship beyond what some schools are able to provide
College, scholarship, and career guidance to help students access future opportunities
Community outreach and seminars that promote STEM education and challenge gender stereotypes
Why Our Work Matters

Although women perform at the same levels of achievement as their male counterparts in STEM classes, they continue to be underrepresented in STEM careers. Women make up only 26% of the STEM workforce, and many girls begin losing interest in STEM during middle school.

Girls Who Math works to change this by helping students maintain their passion for STEM, overcome barriers, and pursue technical careers with confidence. We also recognize that some communities face greater obstacles, which is why we collaborate with organizations such as the Black Student Fund and Latino Student Fund to expand access and support for students from historically underserved backgrounds.

Our Global Impact

Girls Who Math has built a worldwide community of students and volunteers dedicated to making STEM education more accessible.

Our impact includes:

🌎 Students from 32 countries across every continent except Antarctica
👩‍🏫 300+ volunteers supporting STEM education
⏰ 7,000+ hours of tutoring provided
📚 1,500+ hours of STEM classes taught across 10 subjects
🎓 850+ students currently enrolled in tutoring and/or classes
Our Vision

At Girls Who Math, we believe that talent exists everywhere—and opportunity should too. By providing free educational support, mentorship, and resources, we are working toward a future where women and gender minorities from every background can pursue and succeed in STEM.
`


export function normalizePersonalInformation(personalInfo: string): string {
    const formatted = personalInfo.replaceAll("_", " ");
    return formatted[0].toUpperCase() + formatted.slice(1);
}

export const roles = [
        "Tutor",
        "Curriculum",
        "Outreach",
        "Student Matching",
        "Program Operations",
    ];


export function isEqual(comp1: unknown, comp2: unknown): boolean {
    if(Array.isArray(comp1) && Array.isArray(comp2)){
          return JSON.stringify(comp1) === JSON.stringify(comp2);
    }

    return comp1 === comp2;
}

export interface ActionState {
  error: string | null;
  successMessage: string | null;
}

export function parseVolunteerForm(formData: FormData, createdAt: string): VolunteerInformation {
  return {
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    firstName: String(formData.get("firstName") ?? "").trim(),
    lastName: String(formData.get("lastName") ?? "").trim(),
    birthdate: String(formData.get("birthdate") ?? "").trim(),
    roles: formData.getAll("role").map(String),
    subjects: formData.getAll("subject").map(String),
    createdAt,
  };
}

export function validateVolunteerInformation(
  volunteer: VolunteerInformation,
  volunteers: VolunteerInformation[],
  originalEmail?: string,
): string | null {
  if (!volunteer.email || !volunteer.firstName || !volunteer.lastName || !volunteer.birthdate) {
    return "Email, first name, last name, and birthdate are required.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(volunteer.email)) {
    return "Enter a valid email address.";
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(volunteer.birthdate)) {
    return "Enter a valid birthdate.";
  }

  const parsedBirthdate = new Date(`${volunteer.birthdate}T00:00:00`);
  if (Number.isNaN(parsedBirthdate.getTime()) || parsedBirthdate.toISOString().slice(0, 10) !== volunteer.birthdate) {
    return "Enter a valid birthdate.";
  }

  const duplicate = volunteers.some(existing =>
    existing.email.toLowerCase() === volunteer.email &&
    existing.email.toLowerCase() !== originalEmail?.toLowerCase()
  );

  if (duplicate) {
    return "A volunteer with that email already exists.";
  }

  return null;
}