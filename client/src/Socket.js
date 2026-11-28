import { io } from "socket.io-client";

export const initSocket = () => {
    const options = {
        forceNew: true,
        autoConnect: false,
        reconnectionAttempts: Infinity,
        timeout: 10000,
        transports: ["websocket", "polling"],
    };
    return io(process.env.REACT_APP_BACKEND_URL || "http://localhost:5000", options);
}; 
