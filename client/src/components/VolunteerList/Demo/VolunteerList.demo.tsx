import {useState, useEffect, useActionState} from "react";
import { retrieveVolunteers, addVolunteer, retrieveVolunteer } from "../../../services/volunteerList";
import { AddVolunteer } from ".././AddVolunteer";
import EditVolunteerInfo from ".././EditVolunteerInfo";
import { dummyVolunteers } from "../../../services/demo";
import { VolunteerInformation } from "../../../../../shared/utils/lib";



function VolunteerList(){

    const [volunteers, setVolunteers] = useState<VolunteerInformation[]>([]);
    const [showNewVolunteerForm, setShowNewVolunteerForm] = useState(false);
    const [showEditVolunteerFrom, setShowEditVolunteerFrom] = useState(false);


    useEffect(() => {
      async function callRetrieveVolunteers() {
          setVolunteers(dummyVolunteers);
          return;
      }
      callRetrieveVolunteers();
    }, []);
   
    /* Search Form */
    const [search, setSearch] = useState("");
    const [searchMethod, setSearchMethod] = useState("Role");

    /*search bar */
    function handleSearch(e: React.ChangeEvent<HTMLInputElement>){
        setSearch(e.target.value);
    }

    /*search method */
    function handleSearchMethod(e: React.ChangeEvent<HTMLSelectElement>){
        console.log(e.target.value);
        setSearchMethod(e.target.value);
    }

    const addVolunteer = (volunteer: VolunteerInformation) => {
    setVolunteers(prev => [...prev, volunteer]);
    };
    
    function filterVolunteers(){
      const normalizedSearch = search?.toLowerCase();
      const filteredVolunteers = volunteers.filter((volunteer)=>{
        switch(searchMethod) {
          case "First Name":
                return volunteer.firstName?.toLowerCase().includes(normalizedSearch);
          case "Last Name":
                return volunteer.lastName?.toLowerCase().includes(normalizedSearch);
          case "Subject":
                return volunteer.subjects.some(subject =>
                  subject.toLowerCase().includes(normalizedSearch)
                );
          case "Role":
                return volunteer.roles.some(role =>
                  role.toLowerCase().includes(normalizedSearch)
                );
          default:
            return true;
        }
      });
      return filteredVolunteers;
    }

    const filteredVolunteers = filterVolunteers();
      /* Functions to display data properly on cards */

      function getInitials(volunteer: VolunteerInformation) {
        const first = volunteer.firstName;
        return `${first.charAt(0)}${volunteer.lastName.charAt(0)}`.toUpperCase();
      }
  

      function formatData(data = []) {
        if (!Array.isArray(data) || data.length === 0) {
          return "";
        }

        return data
          .map(item => item.charAt(0).toUpperCase() + item.slice(1))
          .join(", ");
      }

      /* Functions to Edit Volunteer */
      const [volunteerInfo, setVolunteerInfo] = useState({})

      function handleRetrieveVolunteer(volunteer: VolunteerInformation) {
        setVolunteerInfo(volunteer);
        setShowEditVolunteerFrom(true);
        }
      
return (
  <div className="volunteer-dashboard">
    <div className="volunteer-header">
      <div>
        <h2 className="dashboard-title">
          Volunteer Information
        </h2>

        <p className="dashboard-subtitle">
          {`Showing ${filteredVolunteers.length} volunteer${
            filteredVolunteers.length !== 1 ? "s" : ""
          } of ${volunteers.length}`}
        </p>
      </div>
    </div>

    <div className="search-toolbar">
      <label>
        Search by:
        <select
          name="searchMethod"
          onChange={handleSearchMethod}
          value={searchMethod}
        >
          <option value="Role">Role</option>
          <option value="First Name">First Name</option>
          <option value="Last Name">Last Name</option>
          <option value="Subject">Subject</option>
        </select>

        <input
          type="text"
          onChange={handleSearch}
          value={search}
          placeholder="Search volunteers..."
        />
      </label>

      <button
        className="add-btn"
        onClick={() => setShowNewVolunteerForm(true)}
      >
        + Add Volunteer
      </button>
    </div>

    <div className="volunteer-grid">
      {filteredVolunteers.length > 0 ? (
        filteredVolunteers.map((volunteer) => (
          <div
            className="volunteer-card"
            key={volunteer.email}
          >
            {/* Left Side of Card */}
            <div className="volunteer-main">
              <div className="avatar-circle">
                {getInitials(volunteer)}
              </div>

              <div className="volunteer-info">
                <h3>
                  {volunteer.firstName} {volunteer.lastName}
                </h3>

                <p>
                  {formatData(volunteer.roles)}
                </p>
              </div>
            </div>

            {/* Right Side */}
            <div className="volunteer-details">
              <div className="badge-section">
                <div className="badge-container">
                  {volunteer.subjects.map((subject) => (
                    <span
                      key={subject}
                      className={`subject-badge-${subject
                        .replace(/[\s/-]/g, "")
                        .toLowerCase()} badge`}
                    >
                      {subject}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button
              className="edit-cards"
              onClick={() => {
                handleRetrieveVolunteer(volunteer);
              }}
            >
              :::
            </button>
          </div>
        ))
      ) : (
        <div className="empty-state">
          <h3>No volunteers found</h3>
          <p>
            Try adjusting your search or reset the filters.
          </p>
        </div>
      )}
    </div>

    {showNewVolunteerForm && (
      <AddVolunteer
        editCurrentVolunteers = {setVolunteers}
        onClose={() => setShowNewVolunteerForm(false)}
      />
    )}

    {showEditVolunteerFrom && (
      <EditVolunteerInfo
        currVolunteerInfo={volunteerInfo}
        closeModal={() => setShowEditVolunteerFrom(false)}
      />
    )}
  </div>
);
}

export default VolunteerList;