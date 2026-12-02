
import { useActionState, useState } from "react";
import {
  classes,
  roles,
  personalInformation,
  normalizePersonalInformation,
} from "../../../../../shared/utils/lib";
import ShowSuccess from ".././ShowSuccess";
import { VolunteerInformation } from "../../../../../shared/utils/lib";


interface AddVolunteerProps {
  editCurrentVolunteers: React.Dispatch<
    React.SetStateAction<VolunteerInformation[]>
  >;
  onClose: () => void;
}

export function AddVolunteer({
  editCurrentVolunteers,
  onClose
}: AddVolunteerProps) {
  const [successMessage, setSuccessMessage] = useState("");

  const [error, submitAction, isPending] = useActionState(
    (_prevError: string | null, newVolunteer: FormData): string | null => {
      const volunteer = {
        email: String(newVolunteer.get("email")),
        firstName: String(newVolunteer.get("first_name")),
        lastName: String(newVolunteer.get("last_name")),
        dateOfBirth: String(newVolunteer.get("birthdate")),
        roles: newVolunteer.getAll("role").map(String),
        subjects: newVolunteer.getAll("subject").map(String),
        createdAt: String(newVolunteer.get("birthdate")),
      };

      try {
        editCurrentVolunteers(prev => [...prev, volunteer])
        setSuccessMessage("Volunteer added (Demo)");
        return null;

      } catch (err) {
        console.error("Error adding volunteer:", err);
        return "Failed to add volunteer.";

      }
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

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
          >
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
