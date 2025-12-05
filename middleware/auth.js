const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const SECRET = process.env.SECRET;
const { Session } = require('../models');

const jwtVerify = promisify(jwt.verify);

// const authenticateJwt = async (req, res, next) => {
//     const authHeader = req.headers.authorization;
//     if (!authHeader) {
//         return res.status(401).json({ message: 'Authorization header missing' });
//     }

//     const token = authHeader.split(' ')[1]; 
    
//     try {
//         // First verify the JWT token
//         let decodedToken;
//         try {
//             decodedToken = await jwtVerify(token, SECRET);
//         } catch (err) {
//             return res.status(401).json({ message: 'Session expired, please log in again' });
//         }

//         if (!decodedToken || typeof decodedToken === 'string') {
//             return res.status(403).json({ message: 'Invalid token' });
//         }

//         // SECURITY FIX: Verify token exists in active sessions
//         const session = await Session.findOne({
//             where: {
//                 token: token,
//                 isActive: true,
//             },
//         });

//         if (!session) {
//             return res.status(401).json({ 
//                 message: 'Session not found or has been invalidated. Please log in again.' 
//             });
//         }

//         // Check if session has expired
//         if (new Date() > new Date(session.expiresAt)) {
//             // Mark session as inactive
//             await Session.update(
//                 { isActive: false },
//                 { where: { id: session.id } }
//             );
//             return res.status(401).json({ 
//                 message: 'Session expired, please log in again' 
//             });
//         }

//         req.user = {
//             id: decodedToken.id,
//             // role: decodedToken.role
//         };

//         next();
//     } catch (error) {
//         return res.status(500).json({ 
//             message: 'Internal server error during authentication',
//             error: error.message 
//         });
//     }
// };


const authenticateJwt = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ message: 'Authorization header missing' });
    }

    const token = authHeader.split(' ')[1]; 
    
    try {
        // SECURITY FIX: Check session FIRST to identify concurrent login scenarios
        // This must be done before JWT verification to correctly identify concurrent logins
        const session = await Session.findOne({
            where: {
                token: token,
            },
        });

        // If no session found at all
        if (!session) {
            // Verify JWT first to give proper error message
            try {
                await jwtVerify(token, SECRET);
            } catch (err) {
                // JWT expired or invalid
                return res.status(401).json({ 
                    message: 'Session expired, please log in again',
                    code: 'SESSION_EXPIRED'
                });
            }
            return res.status(401).json({ 
                message: 'Session not found. Please log in again.',
                code: 'SESSION_NOT_FOUND'
            });
        }

        const now = new Date();
        const expiresAt = new Date(session.expiresAt);
        const isExpired = now > expiresAt;

        // Scenario 1: Session is inactive (was invalidated by concurrent login)
        if (!session.isActive) {
            // If expiresAt is still in the future, it was invalidated by concurrent login
            if (!isExpired) {
                return res.status(401).json({ 
                    message: 'You have been logged out because your account is active on another device.',
                    code: 'CONCURRENT_LOGIN'
                });
            }
            // If expiresAt has passed, treat as expired (even though isActive is false)
            return res.status(401).json({ 
                message: 'Session expired, please log in again',
                code: 'SESSION_EXPIRED'
            });
        }

        // Scenario 2: Session is active but expired
        if (session.isActive && isExpired) {
            // Mark session as inactive
            await Session.update(
                { isActive: false },
                { where: { id: session.id } }
            );
            return res.status(401).json({ 
                message: 'Session expired, please log in again',
                code: 'SESSION_EXPIRED'
            });
        }

        // Now verify the JWT token (session is active and not expired)
        let decodedToken;
        try {
            decodedToken = await jwtVerify(token, SECRET);
        } catch (err) {
            // JWT token expired or invalid - mark session as inactive
            await Session.update(
                { isActive: false },
                { where: { id: session.id } }
            );
            return res.status(401).json({ 
                message: 'Session expired, please log in again',
                code: 'SESSION_EXPIRED'
            });
        }

        if (!decodedToken || typeof decodedToken === 'string') {
            return res.status(403).json({ message: 'Invalid token' });
        }

        req.user = {
            id: decodedToken.id,
            // role: decodedToken.role
        };

        next();
    } catch (error) {
        return res.status(500).json({ 
            message: 'Internal server error during authentication',
            error: error.message 
        });
    }
};
module.exports = { authenticateJwt };


// const jwt = require('jsonwebtoken');
// const SECRET = process.env.SECRET;
// const authenticateJwt = (req, res, next) => {
//     const authHeader = req.headers.authorization;
//     console.log(authHeader);
//     if (authHeader) {
//         const token = authHeader.split(' ')[1];
//         jwt.verify(token, SECRET, (err, decodedToken) => {
// 	    console.log("Token",token);
// 		console.log("Secret",SECRET);
//             console.log(err);
//             console.log(decodedToken);

//             if (err) {
//                 return res.sendStatus(403);
//             }

//             if (!decodedToken) {
//                 return res.sendStatus(403);
//             }

//             if (typeof decodedToken === "string") {
//                 return res.sendStatus(403);
//             }

//             req.headers['userId'] = decodedToken.id;
//             req.headers['userRole'] = decodedToken.role;
//             next();
//         });
//     } else {
//         res.sendStatus(401);
//     }
// };

// module.exports = { authenticateJwt };
