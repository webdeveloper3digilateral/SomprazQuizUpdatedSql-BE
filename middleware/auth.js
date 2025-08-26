const jwt = require('jsonwebtoken');
const SECRET = process.env.SECRET;

const authenticateJwt = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ message: 'Authorization header missing' });
    }

    const token = authHeader.split(' ')[1]; 
    jwt.verify(token, SECRET, (err, decodedToken) => {
        if (err || !decodedToken || typeof decodedToken === 'string') {
            return res.status(403).json({ message: 'Invalid or expired token' });
        }

        req.user = {
            id: decodedToken.id,
            // role: decodedToken.role
        };

        next();
    });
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
