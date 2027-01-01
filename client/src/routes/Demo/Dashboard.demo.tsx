import VolunteerList from "../../components/VolunteerList/Demo/VolunteerList.demo.tsx";
import { useAuth } from "../../context/AuthContext.jsx";
import ShowInactiveVolunteers from "../../components/ShowInactiveVolunteers/ShowInactiveVolunteers.tsx";
import StudentFeedBackForm from "../../components/StudentFeedbackForm/StudentFeedbackForm.jsx";
import VolunteerHours from "../../components/VolunteerHours/VolunteerHours.jsx";
import Sidebar from "../../components/Sidebar/Dev/Sidebar.tsx";

function Dashboard() {
  return (
    <div className="flex flex-col gap-6 p-4 md:flex-row md:items-start">
      <Sidebar className="max-md:w-full md:sticky md:top-4 md:h-[calc(100vh-2rem)]" />

      <div className="flex min-w-0 flex-1 flex-col gap-8 xl:flex-row xl:gap-6">
        <main className="flex min-w-0 flex-col gap-8 xl:flex-[3]">
          <VolunteerList />
          <VolunteerHours />
        </main>

        <aside className="flex min-w-0 flex-col gap-8 xl:flex-1">
          <ShowInactiveVolunteers />
          <StudentFeedBackForm />
        </aside>
      </div>
    </div>
  );
}

export default Dashboard