import express from "express";
import Groq from "groq-sdk";
import dotenv from "dotenv";
import { emailSchema } from "./schema.js";
import { organizationMission, organizationName, } from "../shared/utils/lib.ts";
import { requireAuth } from "./auth-middleware.js";

dotenv.config();

const router = express.Router();

const client = new Groq({
  apiKey: process.env.AI_KEY,
});

const MAX_INPUT_CHARS = 20_000;

const fewShotPrompt = [
  {
    role: "assistant",
    content: JSON.stringify({
      emails: [
        {
          to: "olivia.williams@example.com",
          subject: "We Miss Your Impact",
          greeting: "Dear Olivia,",
          body: "Thank you for the 18 hours you dedicated to supporting our outreach programs. Your commitment helped advance our mission of making STEM education inclusive and accessible to every student. We would be delighted to welcome you back and hope you will consider volunteering with us again.",
          closing: "Best regards,\nGWM"
        }
      ]
    })
  },
  {
    role: "assistant",
    content: JSON.stringify({
      emails: [
        {
          to: "cat.johnson@example.com",
          subject: "Thank You for Volunteering",
          greeting: "Dear Cat,",
          body: "Thank you for dedicating 21 hours to geometry tutoring and supporting our students. Your guidance directly contributes to our mission of making STEM education accessible and empowering learners to build confidence. We would love to have you return and continue making an impact with our organization.",
          closing: "Best wishes,\nGWM"
        }
      ]
    })
  },
  {
    role: "assistant",
    content: JSON.stringify({
      emails: [
        {
          to: "james.lee@example.com",
          subject: "Your Impact Matters",
          greeting: "Hello James,",
          body: "We truly appreciate the time and energy you contributed as a volunteer. Your dedication helped us further our mission of creating inclusive and accessible opportunities for students interested in STEM. We hope you will consider returning and continuing the meaningful work you started with us.",
          closing: "Warm regards,\nGWM"
        }
      ]
    })
  }
];

const messages = [
  {
    role: "system",
    content: `
  You are ${organizationName}'s personal assistant.

  Write thoughtful, formal, professional emails to inactive volunteers.

  Each email must contain:
  - volunteer email
  - subject under 7 words
  - greeting
  - 3 sentence body
  - mention ${organizationMission}
  - encourage returning
  - polite sign-off
  `
    }
  ];

function findEmailAddresses(volunteerData) {
  const matches = volunteerData.matchAll(/"([^"\s@]+@[^"\s@]+)"/g);
  return [...new Set([...matches].map(([, address]) => address.toLowerCase()))];
}

function sortResults(generated, requested) {
  const missing = new Set(requested);
  const emails = [];

  for (const email of generated) {
    // delete() returns true only the first time a requested address appears.
    if (missing.delete(String(email?.to).toLowerCase())) {
      emails.push(email);
    }
  }
  const failed = [...missing];

  return { emails, failed };
}


/**
 * @route POST /generateEmails
 * @summary Draft a re-engagement email for each inactive volunteer. Does not send them.
 * @param {Object} req.body - Volunteer data, including each volunteer's email address
 * @return {Object} 200 - { status: "success", data: { emails: [...] } }
 * @return {Object} 400 - Volunteer data is missing
 * @return {Object} 413 - Volunteer data is too large
 * @return {Object} 500 - Email generation failed
 */
router.post("/generateEmails", requireAuth, async (req, res) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json({ error: "Volunteer data is required." });
  }

  const volunteerData = JSON.stringify(req.body);
  if (volunteerData.length > MAX_INPUT_CHARS) {
    return res.status(413).json({ error: "Too much volunteer data in one request." });
  }

  const requested = findEmailAddresses(volunteerData);
  if (requested.length === 0) {
    return res.status(400).json({ error: "No volunteer email addresses found." });
  }

  try {
    const response = await client.chat.completions.create({
      model: process.env.AI_MODEL,
      messages: [
        ...messages,
        ...fewShotPrompt,
        {
          role: "user",
          content: JSON.stringify(req.body),
        },
      ],
      response_format: emailSchema,
    });

    const result = JSON.parse(
      response.choices[0].message.content
    );

    const { emails, failed } = sortResults(result.emails, requested);


    if (emails.length === 0) {
      throw new Error("Model returned no usable emails.");
    }

    if (failed.length > 0) {
      console.warn(`Missed ${failed.length} of ${requested.length} volunteers.`);
      return res.json({
        status: "partial",
        data: { emails },
        error: `Could not generate emails for: ${failed.join(", ")}`,
        failed,
      });
    }
    
    res.json({
      status: "success",
      data: { emails },
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: "Failed to generate email.",
    });
  }
});

export default router;