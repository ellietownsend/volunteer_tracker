import { createBrowserRouter, Navigate } from "react-router-dom";

import SignInForm from "./src/components/SignInForm/SignInForm";
import RootRedirect from "./src/routes/Rootdirectory";
import DevDashboard from "./src/routes/Dev/Dashboard";
import DemoDashboard from "./src/routes/Demo/Dashboard.demo";

const isDemoMode = import.meta.env.VITE_DEMO_MODE?.toLowerCase() === "true";
const Dashboard = isDemoMode ? DemoDashboard : DevDashboard;

const routes = [
    {
        path: '/sign-in',
        element: <SignInForm />
    },
    {
        path: '/',
        element: <Navigate to="/sign-in" />
    },
    {

        path: "/dashboard",
        element: <> 
            <RootRedirect>
                <Dashboard />
            </RootRedirect>
            </>
    }
]
const router = createBrowserRouter(routes)

export default router;