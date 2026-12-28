import { useEffect, useState } from "react";
import {
  draftUsingEmailAPI,
  generateEmailToInactiveVolunteers,
  getInactiveVolunteers,
  googleTokenExist,
  type InactiveVolunteer,
} from "../src/services/showInactiveVolunteers";


export const STATUS = {
  LOADING: "loading",
  LOAD_FAILED: "loadFailed",
  READY: "ready",
  GENERATING: "generating",
  DRAFTING: "drafting",
  DONE: "done",
  BLOCKED: "blocked",
};

function describeError(prefix: string, error: unknown) {
  const reason =
    typeof error === "string"
      ? error.trim()
      : error instanceof Error
        ? error.message
        : "";
  return `${prefix}: ${reason || "An unexpected error occurred."}`;
}

/**
 * Loads the inactive volunteers and drafts outreach emails in Gmail.
 *
 * @param {string | undefined} userId - The logged-in user's id.
 */
export function useInactiveVolunteers(userId: string | undefined) {
  const [volunteers, setVolunteers] = useState<InactiveVolunteer[]>([]);
  const [isGmailConnected, setIsGmailConnected] = useState(false);
  const [status, setStatus] = useState(STATUS.LOADING);
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    // Clear the previous user's data before loading the next user's.
    setVolunteers([]);
    setIsGmailConnected(false);
    setStatus(STATUS.LOADING);
    setErrorMessage("");

    if (!userId) return;

    // Set by the cleanup below, so a slow response for an old user is ignored.
    let isStale = false;

    async function loadPage() {
      // allSettled, not all: a failed Gmail check shouldn't hide the volunteers.
      const [volunteersResult, gmailResult] = await Promise.allSettled([
        getInactiveVolunteers(),
        googleTokenExist(),
      ]);

      if (isStale) return;

      if (volunteersResult.status === "rejected") {
        setErrorMessage(
          describeError(
            "Failed to load inactive volunteers",
            volunteersResult.reason
          )
        );
        setStatus(STATUS.LOAD_FAILED);
        return;
      }

      if (gmailResult.status === "rejected") {
        setErrorMessage(
          describeError("Failed to check Gmail sign-in", gmailResult.reason)
        );
      } else {
        setIsGmailConnected(Boolean(gmailResult.value));
      }

      setVolunteers(volunteersResult.value ?? []);
      setStatus(STATUS.READY);
    }

    loadPage();

    return () => {
      isStale = true;
    };
  }, [userId, refreshKey]);

  async function draftEmails() {
    let errorPrefix = "Failed to make emails";
    setErrorMessage("");

    if (volunteers.length === 0) return;

    try {
      setStatus(STATUS.GENERATING);
      const emails = await generateEmailToInactiveVolunteers(volunteers);

      errorPrefix = "Failed to make drafts";
      setStatus(STATUS.DRAFTING);
      const draftResponse = await draftUsingEmailAPI(emails);
      console.log("[draft diagnostics] hook received draft response:", draftResponse);

      setRefreshKey((key) => key + 1);

      setStatus(STATUS.DONE);
    } catch (error) {
      const message = typeof error === "object" && error && "message" in error
        ? String(error.message)
        : String(error);

      if (message.includes("contact date could not be saved")) {
        setErrorMessage(message);
        setStatus(STATUS.BLOCKED);
        return;
      }

      setErrorMessage(describeError(errorPrefix, error));
      setStatus(STATUS.READY);
    }
  }

  return {
    volunteers,
    isGmailConnected,
    status,
    errorMessage,
    draftEmails,
  };
}