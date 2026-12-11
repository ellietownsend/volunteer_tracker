import { useActionState } from "react";
import VolunteerForm from "./VolunteerForm.demo";

import {
  parseVolunteerForm,
  validateVolunteerInformation,
  type ActionState,
  type VolunteerInformation,
} from "../../../../../shared/utils/lib";

interface AddVolunteerProps {
  currentVolunteers: VolunteerInformation[];
  editCurrentVolunteers: React.Dispatch<
    React.SetStateAction<VolunteerInformation[]>
  >;
  onClose: () => void;
}

export function AddVolunteer({
  currentVolunteers,
  editCurrentVolunteers,
  onClose,
}: AddVolunteerProps) {

  const [state, submitAction, isPending] = useActionState(
    (_previousState: ActionState, formData: FormData): ActionState => {
      const volunteer = parseVolunteerForm(formData, new Date().toISOString());
      const validationError = validateVolunteerInformation(volunteer, currentVolunteers);

      if (validationError) {
        return { error: validationError, successMessage: null };
      }

      editCurrentVolunteers(previous => [...previous, volunteer]);

      return {
        error: null,
        successMessage: "Volunteer added successfully!",
      };
    },
    { error: null, successMessage: null }
  );

  return (
    <VolunteerForm
      title="Sign up a new volunteer"
      description="Fill out the information below to add a new volunteer."
      buttonText="Add Volunteer"
      onClose={onClose}
      submitAction={submitAction}
      isPending={isPending}
      error={state.error}
      successMessage={state.successMessage}
    />
  );
}
