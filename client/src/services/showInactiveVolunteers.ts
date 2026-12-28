import supabase from '../../supabase-client.js';

const API_URL = import.meta.env.VITE_API_URL;



export async function getInactiveVolunteers() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data, error } = await supabase
        .from('hours')
        .select(`
            email,
            first_name,
            last_name,
            hours,
            last_volunteered,
            last_contacted_at,
            volunteer (
                subject,
                role
            )
        `)
        .lt('last_volunteered', thirtyDaysAgo.toISOString())
        .or(`last_contacted_at.is.null,last_contacted_at.lt.${sevenDaysAgo.toISOString()}`);

    if (error) {
        throw new Error(`Failed to get inactive volunteers: ${error.message}`);
    }

    return formatData(data);
}

export interface VolunteerData {
  email: string;
  first_name: string;
  last_name: string;
  hours: number;
  last_volunteered: string;
  last_contacted_at: string | null;
  volunteer: {
    role: string[];
    subject: string[];
  }[];
}

export interface InactiveVolunteer {
  email: string;
  first_name: string;
  last_name: string;
  hours: number;
  last_volunteered: string;
  last_contacted_at: string | null;
  role: string[];
  subject: string[];
}

function formatData(data: VolunteerData[]) {
  return data.map(({ volunteer, ...rest }) => ({
    ...rest,
    role: volunteer?.[0]?.role ?? [],
    subject: volunteer?.[0]?.subject ?? [],
  }));
}



export async function googleTokenExist() {
    const response = await authedFetch("/auth/google/status");

    if (!response.ok) {
        throw new Error("Unable to check Google sign-in status");
    }

    const data = await response.json();
    return data.connected;
}

export async function authedFetch(path: string, options: RequestInit = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not logged in");

  return fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      Authorization: `Bearer ${session.access_token}`,
    },
  });
}


export async function redirectToGoogleAuth() {
  const res = await authedFetch("/auth/google/start", { method: "POST" });

  if (!res.ok) {
    throw new Error("Unable to start Google authorization");
  }

  const { url } = await res.json();
  window.location.assign(url);
}

export async function generateEmailToInactiveVolunteers(inactiveVolunteers: InactiveVolunteer[]) {
  if (!Array.isArray(inactiveVolunteers) || inactiveVolunteers.length === 0) {
    throw new Error("No inactive volunteers provided");
  }

  const response = await authedFetch("/api/generateEmails", {
    method: "POST",
    body: JSON.stringify(inactiveVolunteers), 
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Request to generate emails for volunteers failed");
  }

  const formattedResponse = await response.json();
  const generatedEmails = Array.isArray(formattedResponse?.data)
  ? formattedResponse.data
  : formattedResponse?.data?.emails;

  if (!Array.isArray(generatedEmails) || generatedEmails.length === 0) {
    throw new Error("The email generator returned no emails");
  } 

  return generatedEmails;
}

export async function draftUsingEmailAPI(generatedEmails: unknown[]) {
  
  if (!Array.isArray(generatedEmails) || generatedEmails.length === 0) {
    throw new Error("No generated emails provided");
  }

  console.log("[draft diagnostics] outgoing generatedEmails:", generatedEmails);

  const response = await authedFetch("/draftemails", {
    method: "POST",
    body: JSON.stringify({ generatedEmails }),
  });

  console.log("[draft diagnostics] draft HTTP status:", response.status);

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Unable to draft emails to email API for draft generation");
  }

  const draftResponse = await response.json();
  console.log("[draft diagnostics] draft response:", draftResponse);
  return draftResponse;
}





