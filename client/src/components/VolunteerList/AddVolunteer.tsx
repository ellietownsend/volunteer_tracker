
import { useActionState, useState } from "react";
import {
  classes,
  roles,
  personalInformation,
  normalizePersonalInformation,
} from "../../../../shared/utils/lib";
import ShowSuccess from "./ShowSuccess";
import "../../styles/VolunteerTable.css";
import { addVolunteer } from "../../services/volunteerList";
import { addDemoVolunteer } from "../../services/demo";

interface AddVolunteerProps {
  onClose: () => void;
  onAddVolunteer?: (volunteer: any) => void;
}

export function AddVolunteer({
  onClose,
  onAddVolunteer,
}: AddVolunteerProps) {

  const demoMode =
    import.meta.env.VITE_DEMO_MODE?.toLowerCase() === "true";

  const [successMessage, setSuccessMessage] = useState("");

  const [error, submitAction, isPending] = useActionState(
    async (_prevError: string | null, newVolunteer: FormData) => {

      const volunteer = {
        email: String(newVolunteer.get("email")),
        first_name: String(newVolunteer.get("first_name")),
        last_name: String(newVolunteer.get("last_name")),
        birthdate: String(newVolunteer.get("birthdate")),
        role: newVolunteer.getAll("role").map(String),
        subject: newVolunteer.getAll("subject").map(String),
      };

      // DEMO MODE: Update React state only
      if (demoMode) {
        onAddVolunteer?.({
          ...volunteer,
          id: crypto.randomUUID(),
        });
        
        setSuccessMessage("Volunteer added (Demo)");
        return null;
      }

      // NORMAL MODE: Save to Supabase
      const { success, error } = await addVolunteer(volunteer);

      if (!success) {
        return error;
      }

      setSuccessMessage("Volunteer added successfully");
      return null;
    },
    null
  );

  return (
    <div className="modal-overlay">
      <div className="modal">

        <div className="modal-header">
          <div>
            <h1>Sign up a new volunteer</h1>
            <p>
              Fill out the information below to add a new volunteer.
            </p>
          </div>

          <button type="button" className="modal-close" onClick={onClose}>
            X
          </button>
        </div>

        <form action={submitAction}>

          <h2 className="section-title">Personal Information</h2>

          <div className="form-grid">
            {personalInformation.map((item) => (
              <div className="field" key={item}>
                <label htmlFor={item}>
                  {normalizePersonalInformation(item)}
                </label>

                <input
                  type="text"
                  required
                  name={item}
                  id={item}
                />
              </div>
            ))}
          </div>

          <h2 className="section-title subjects">Subjects</h2>

          <div className="subject-group">
            {classes.map((className) => (
              <label key={className} className="choice-card">
                <input
                  type="checkbox"
                  name="subject"
                  value={className}
                />
                <span>{className}</span>
              </label>
            ))}
          </div>

          <h2 className="section-title roles">Roles:</h2>

          <div className="role-group">
            {roles.map((role) => (
              <label key={role} className="choice-card">
                <input
                  type="checkbox"
                  name="role"
                  value={role}
                />
                <span>{role}</span>
              </label>
            ))}
          </div>

          <div className="modal-actions">
            <button
              type="submit"
              className="submit-btn"
              disabled={isPending}
            >
              {isPending ? "Adding..." : "Add Volunteer"}
            </button>
          </div>

          {error && <p>{error}</p>}

          {successMessage && (
            <ShowSuccess
              whatSucceeded={successMessage}
              onClose={onClose}
            />
          )}

        </form>
      </div>
    </div>
  );
}
