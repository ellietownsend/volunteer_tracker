import {
  classes,
  roles,
  personalInformation,
  normalizePersonalInformation,
  type VolunteerInformation,
} from "../../../../../shared/utils/lib";

import ShowSuccess from "../ShowSuccess";
import "../../../styles/VolunteerTable.css";

interface VolunteerFormProps {
  title: string;
  description: string;
  buttonText: string;
  initialData?: VolunteerInformation;
  showRemove?: boolean;
  onClose: () => void;
  submitAction: (formData: FormData) => void;
  isPending: boolean;
  error?: string | null;
  successMessage?: string | null;
}

export default function VolunteerForm({
  title,
  description,
  buttonText,
  initialData,
  showRemove = false,
  onClose,
  submitAction,
  isPending,
  error,
  successMessage,
}: VolunteerFormProps) {

  return (
    <div className="modal-overlay">
      <div className="modal">

        <div className="modal-header">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={isPending}
          >
            X
          </button>
        </div>

        <form action={submitAction}>

          <h2 className="section-title">
            Personal Information
          </h2>

          <div className="form-grid">
            {personalInformation.map((item) => (
              <div className="field" key={item}>
                <label htmlFor={item}>
                  {normalizePersonalInformation(item)}
                </label>

                <input
                  type={item === "birthdate" ? "date" : item === "email" ? "email" : "text"}
                  required
                  name={item}
                  id={item}
                  defaultValue={String(
                    (initialData as Record<string, unknown> | undefined)?.[item] ?? ""
                  )}
                />
              </div>
            ))}
          </div>

          <h2 className="section-title subjects">
            Subjects
          </h2>

          <div className="subject-group">
            {classes.map((className) => (
              <label key={className} className="choice-card">
                <input
                  type="checkbox"
                  name="subject"
                  value={className}
                  defaultChecked={initialData?.subjects?.includes(className)}
                />

                <span>{className}</span>
              </label>
            ))}
          </div>

          <h2 className="section-title roles">
            Roles
          </h2>

          <div className="role-group">
            {roles.map((role) => (
              <label key={role} className="choice-card">
                <input
                  type="checkbox"
                  name="role"
                  value={role}
                  defaultChecked={initialData?.roles?.includes(role)}
                />

                <span>{role}</span>
              </label>
            ))}
          </div>

          <div className="modal-actions">

            {showRemove && (
              <div className="remove-volunteer-container">
                <input
                  id="remove-volunteer-btn"
                  name="remove-volunteer-btn"
                  type="checkbox"
                  className="remove-volunteer-checkbox"
                  disabled={isPending}
                />

                <div className="remove-volunteer-text">
                  <label htmlFor="remove-volunteer-btn">
                    Remove Volunteer
                  </label>

                  <span className="remove-warning">
                    Warning: This action cannot be undone.
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="submit-btn"
              disabled={isPending}
            >
              {isPending ? "Processing..." : buttonText}
            </button>

          </div>

          {error && <p role="alert">{error}</p>}

          {!error && successMessage && (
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
