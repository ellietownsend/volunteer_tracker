import { useEffect, useState } from "react";


export default function DisplayInactiveVolunteers({ volunteers }){
    console.log(volunteers);
        return  ( 
            <div className="inactive-volunteers-page">
                <div className="inactive-volunteers-card">

                    <div className="inactive-icon">
                        🤝
                    </div>

                    <h2>Emails drafted to:</h2>

                   <ul className="inactive-volunteers-list">
                        {(Array.isArray(volunteers) ? volunteers : []).map((volunteer, index) => (
                            <li key={volunteer.to || volunteer.email || index}>
                                {volunteer.to || volunteer.email || "Draft created"}
                            </li>
                        ))}
                    </ul>

                     <div className="inactive-info">
                            <span>
                            Look in your email drafts to offically send email. 
                            </span>
                     </div>

                </div>
            </div>
            );
    }