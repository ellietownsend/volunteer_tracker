import VolunteerList from "../../components/VolunteerList/Demo/VolunteerList.demo.tsx";
import { useAuth } from "../../context/AuthContext.jsx";
import ShowInactiveVolunteers from "../../components/ShowInactiveVolunteers/ShowInactiveVolunteers.tsx";
import "../../styles/Dashboard.css";
import StudentFeedBackForm from "../../components/StudentFeedbackForm/StudentFeedbackForm.jsx";
import VolunteerHours from "../../components/VolunteerHours/VolunteerHours.jsx";
import Sidebar from "../../components/Sidebar/Dev/Sidebar.tsx";

function Dashboard(){
    return (
        <>
            <Sidebar />
            
            <div className="page">
                <main>
                    <VolunteerList />
                    <VolunteerHours />
                </main>

                <aside>
                    <ShowInactiveVolunteers />
                    <StudentFeedBackForm />

                </aside>
            </div>
        
        </>
    
    
    );
}

export default Dashboard