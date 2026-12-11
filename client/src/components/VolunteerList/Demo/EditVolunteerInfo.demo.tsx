import { useActionState } from "react";
import VolunteerForm from "./VolunteerForm.demo";

import {
  parseVolunteerForm,
  validateVolunteerInformation,
  type ActionState,
  type VolunteerInformation,
} from "../../../../../shared/utils/lib";

interface EditVolunteerProps {
  updatedVolunteer: VolunteerInformation;
  currentVolunteers: VolunteerInformation[];
  editCurrentVolunteers: React.Dispatch<
    React.SetStateAction<VolunteerInformation[]>
  >;
  onClose: () => void;
}

export function EditVolunteerInfo({
  updatedVolunteer,
  currentVolunteers,
  editCurrentVolunteers,
  onClose,
}: EditVolunteerProps) {

  const [state, submitAction, isPending] = useActionState(
    (_previousState: ActionState, formData: FormData): ActionState => {
      if (formData.get("remove-volunteer-btn") === "on") {
        editCurrentVolunteers(previous =>
          previous.filter(
            volunteer => volunteer.email !== updatedVolunteer.email
          )
        );

        return {
          error: null,
          successMessage: "Volunteer removed successfully!",
        };
      }

      const updated = parseVolunteerForm(formData, updatedVolunteer.createdAt);
      const validationError = validateVolunteerInformation(
        updated,
        currentVolunteers,
        updatedVolunteer.email
      );

      if (validationError) {
        return { error: validationError, successMessage: null };
      }

      editCurrentVolunteers(previous =>
        previous.map(volunteer =>
          volunteer.email === updatedVolunteer.email
            ? updated
            : volunteer
        )
      );

      return {
        error: null,
        successMessage: "Volunteer updated successfully!",
      };
    },
    { error: null, successMessage: null }
  );

  return (
    <VolunteerForm
      title={`Change ${updatedVolunteer.firstName}'s info`}
      description="Change any box's information. If the box is not changed, that information will remain the same."
      buttonText="Update"
      initialData={updatedVolunteer}
      showRemove={true}
      onClose={onClose}
      submitAction={submitAction}
      isPending={isPending}
      error={state.error}
      successMessage={state.successMessage}
    />
  );
}
