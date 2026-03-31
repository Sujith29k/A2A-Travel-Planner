import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App";
import "./styles/globals.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <BrowserRouter>
            <App />
            <Toaster
                position="bottom-right"
                toastOptions={{
                    className: "font-sans text-sm",
                    duration: 4000,
                    style: {
                        background: "#0B0D0E",
                        color: "#F7F8F8",
                        borderRadius: "8px",
                        padding: "12px 16px",
                    },
                    success: {
                        iconTheme: {
                            primary: "#14B8A6",
                            secondary: "#F7F8F8",
                        },
                    },
                    error: {
                        iconTheme: {
                            primary: "#EF4444",
                            secondary: "#F7F8F8",
                        },
                    },
                }}
            />
        </BrowserRouter>
    </React.StrictMode>,
);
