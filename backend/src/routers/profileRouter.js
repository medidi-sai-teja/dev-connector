const {auth} = require("../middlewares/authMiddleware.js");
const {validateEditProfile} = require("../utils/userInputValidation.js")
const {UserModel} = require("../models/userModel.js");
const express = require('express');
const multer = require('multer');
const cloudinary = require('../config/cloudinary.js');



const profileRouter = express.Router();
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) {
            return callback(new Error('Please upload a JPEG, PNG, WebP, or GIF image.'));
        }
        callback(null, true);
    },
});


profileRouter.get('/profile/view', auth, async (req, res)=>{
  
    try{
        res.status(200).send(req.user);
    }catch(err){ 
        console.log(err);
        res.status(404).send(err)
    }

})

profileRouter.patch('/profile/edit', auth, validateEditProfile, async (req, res)=>{
    
    try{
        let userFromDB = req.user;
        if(userFromDB){
            Object.assign(userFromDB, req.body);
            await userFromDB.save();

            const updatedUser = userFromDB.toObject();
            delete updatedUser.password;
            delete updatedUser.profilePicturePublicId;
            delete updatedUser.refreshTokens;
            res.status(200).json({ data: updatedUser });
        }
    }catch(err){
        console.log(err)
        res.status(400).send(err.message)
    }

})

profileRouter.post('/profile/photo', auth, upload.single('profilePicture'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).send('Choose an image to upload.');
        }

        if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
            return res.status(503).send('Profile image storage is not configured.');
        }

        const user = await UserModel.findById(req.user._id).select('+profilePicturePublicId');
        const uploadResult = await new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: 'devconnector/profile-pictures',
                    resource_type: 'image',
                    transformation: [{ width: 800, height: 800, crop: 'limit' }],
                },
                (error, result) => error ? reject(error) : resolve(result)
            );
            stream.end(req.file.buffer);
        });

        const previousPublicId = user.profilePicturePublicId;
        user.profilePictureURL = uploadResult.secure_url;
        user.profilePicturePublicId = uploadResult.public_id;
        await user.save();

        if (previousPublicId) {
            cloudinary.uploader.destroy(previousPublicId).catch((error) => {
                console.error('Unable to remove previous profile image:', error.message);
            });
        }

        const safeUser = user.toObject();
        delete safeUser.password;
        delete safeUser.profilePicturePublicId;
        res.status(200).json({ user: safeUser });
    } catch (err) {
        res.status(400).send(err.message);
    }
});

profileRouter.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).send('Image must be 5 MB or smaller.');
    }
    if (err) {
        return res.status(400).send(err.message);
    }
    next();
});

// find by email in the body and delete
profileRouter.delete('/profile/delete-account', auth, async (req, res)=>{
  
    try{    
        const userFromDB = req.user;
        await userFromDB.deleteOne()
        console.log(userFromDB);
        res.send("Successfully deleted user!!");
    }
    catch(err){
        console.log(err);
        res.send(err.message);
    }

})

module.exports = {profileRouter}