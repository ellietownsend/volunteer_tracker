<<<<<<< Updated upstream
//import VolunteerList from "../components/VolunteerList/Demo/VolunteerList.demo.tsx";
=======
import VolunteerList from "../components/VolunteerList/Demo/VolunteerList.demo.tsx";
>>>>>>> Stashed changes
import { useAuth } from "../context/AuthContext.jsx";
import ShowInactiveVolunteers from "../components/ShowInactiveVolunteers/ShowInactiveVolunteers.tsx";
import "../styles/Dashboard.css";
import StudentFeedBackForm from "../components/StudentFeedbackForm/StudentFeedbackForm.jsx";
import VolunteerHours from "../components/VolunteerHours/VolunteerHours.jsx";
import Signout from "../components/Signout/Signout.jsx";
import Header from "../components/Header/Header.tsx";

function Dashboard(){
    return (
        <>
            <Header />
            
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
            <Signout />
        
        </>
    
    
    );
}

export default Dashboard