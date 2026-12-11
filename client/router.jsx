import { createBrowserRouter, Navigate } from "react-router-dom";

import Dashboard from "./src/routes/Demo/Dashboard.demo";
import SignInForm from "./src/components/SignInForm/SignInForm";
import RootRedirect from "./src/routes/Rootdirectory";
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