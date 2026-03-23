import jwt, { decode } from "jsonwebtoken";

export const blocklist = [];

export const auth = (req, res, next) => {
    const token = req.headers.authorization;

    if (!token) {
        return res.status(401).json({ message: "Token not found" });
    }

    if (blocklist.includes(token)) {
        return res.status(401).json({ message: "Token is blocked" });
    }

    try {
        const decoded = jwt.verify(token, "secretkey");
        req.user = decoded;
        next();
    }
    catch (error) {
        return res.status(401).json({ message: "Invalid token" });
    }
}

