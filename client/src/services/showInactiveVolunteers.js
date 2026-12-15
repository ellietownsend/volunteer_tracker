import supabase from '../../supabase-client.js';

export async function getInactiveVolunteers(){
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const {data, error } = await supabase
    .from('hours')
    .select(`
        email, 
        first_name, 
        last_name, 
        hours, 
        last_volunteered,
        volunteer (
            subject,
            role
        )`
    )
    .lt('last_volunteered', thirtyDaysAgo.toISOString());

    if (error){
         throw new Error(`Failed to get inactive volunteers: ${error.message}`);
    }
    
    return formatData(data);
}

 function formatData(data){
    const formattedData = data.map(({ volunteer, ...rest }) => ({
        ...rest,
        role: volunteer?.role ?? [],
        subject: volunteer?.subject ?? []
    }));

    return formattedData;
    }


export async function googleTokenExist(uuid) {
    const response = await fetch(
        `/api/auth/google/status?uuid=${uuid}`,
        {
        credentials: "include",
        }
    );
    const data = await response.json();
    return data.connected;
}

const API_URL = import.meta.env.VITE_API_URL;

export async function authedFetch(path, options = {}) {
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


export async function redirectToGoogleAuth(){
    const res = await authedFetch("/auth/google/start", { method: "POST" });
    const { url } = await res.json();
    window.location.href = url;

    const status = await authedFetch("/auth/google/status").then(r => r.json());

    await authedFetch("/draftemails", {
    method: "POST",
    body: JSON.stringify({ generatedEmails }),
    });
}


 export async function generateEmailToInactiveVolunteers(inactiveVolunteers){
    console.log("getting to generateEmailToInactiveVolunteers in js");
            const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
            const response = await fetch(`${API_URL}/api/generateEmails`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(inactiveVolunteers),
          });

          if(!response.ok){
            throw new Error("Request to generate emails for volunteers failed");
          }

          const formattedResponse = await response.json();
          return formattedResponse.data.emails;
}

export async function draftUsingEmailAPI(uuid, generatedEmails){
        const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
        const response = await fetch(`${API_URL}/api/draftEmails`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({uuid, generatedEmails}),
        })

        if(!response.ok){
            throw new Error("Unable to draft emails to email API for draft generation");
        }

        const draftedEmails = await response.json();

        return draftedEmails;

    
}



