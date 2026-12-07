import { useEffect, useState } from "react";
import UserCard from "./UserCard";
import api from "../utils/api";
import { useDispatch } from "react-redux";
import { addUser } from "../utils/userSlice";

const EditProfile = ({ user }) => {
  const [name, setName] = useState(user.name);
  const [profilePictureURL, setProfilePictureURL] = useState(user.profilePictureURL || "https://static.vecteezy.com/system/resources/thumbnails/068/203/135/small/abstract-human-silhouette-with-blue-gradient-isolated-on-transparent-background-png.png");
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [age, setAge] = useState(user.age || "");
  const [gender, setGender] = useState(user.gender || "");
  const [about, setAbout] = useState(user.about || "");
  const [skills, setSkills] = useState(user.skills || []);
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  const [showToast, setShowToast] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const handlePhotoSelection = (event) => {
    const file = event.target.files?.[0];
    setError("");
    if (file && file.size > 5 * 1024 * 1024) {
      setError("Image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    setSelectedPhoto(file || null);
    setPhotoPreview(file ? URL.createObjectURL(file) : "");
  };

  const uploadPhoto = async () => {
    if (!selectedPhoto) return;
    setError("");

    const formData = new FormData();
    formData.append("profilePicture", selectedPhoto);
    setIsUploadingPhoto(true);

    try {
      const res = await api.post("/profile/photo", formData);
      setProfilePictureURL(res.data.user.profilePictureURL);
      setSelectedPhoto(null);
      setPhotoPreview("");
      dispatch(addUser(res.data.user));
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (err) {
      setError(err.response?.data || "Unable to upload profile image.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const saveProfile = async () => {
    //Clear Errors
    setError("");
    try {
      const res = await api.patch(
        "/profile/edit",
        {
          name,
          profilePictureURL,
          age,
          gender,
          about,
          skills
        }
      );
      dispatch(addUser(res?.data?.data));
      setShowToast(true);
      setTimeout(() => {
        setShowToast(false);
      }, 3000);
    } catch (err) {
      setError(err.response.data);
    }
  };

  return (
    <>
      <div className="flex justify-center my-10">
        <div className="flex justify-center mx-10">
          <div className="card bg-base-300 w-96 shadow-xl">
            <div className="card-body">
              <h2 className="card-title justify-center">Edit Profile</h2>
              <div>
                <label className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">Name:</span>
                  </div>
                  <input
                    type="text"
                    value={name}
                    className="input input-bordered w-full max-w-xs"
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">Age:</span>
                  </div>
                  <input
                    type="text"
                    value={age}
                    className="input input-bordered w-full max-w-xs"
                    onChange={(e) => setAge(e.target.value)}
                  />
                </label>
                <label className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">Gender:</span>
                  </div>
                  <input
                    type="text"
                    value={gender}
                    className="input input-bordered w-full max-w-xs"
                    onChange={(e) => setGender(e.target.value)}
                  />
                </label>
                <div className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">Profile photo</span>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="file-input file-input-bordered w-full"
                    onChange={handlePhotoSelection}
                  />
                  <span className="mt-1 text-xs opacity-70">JPEG, PNG, WebP, or GIF. Maximum 5 MB.</span>
                  {selectedPhoto && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm mt-2"
                      onClick={uploadPhoto}
                      disabled={isUploadingPhoto}
                    >
                      {isUploadingPhoto ? "Uploading..." : "Upload photo"}
                    </button>
                  )}
                </div>
                <label className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">About:</span>
                  </div>
                  <input
                    type="text"
                    value={about}
                    className="input input-bordered w-full max-w-xs"
                    onChange={(e) => setAbout(e.target.value)}
                  />
                </label>
                 <label className="form-control w-full max-w-xs my-2">
                  <div className="label">
                    <span className="label-text">Skills:</span>
                  </div>
                  <input
                    type="text"
                    value={skills}
                    className="input input-bordered w-full max-w-xs"
                    onChange={(e) => setSkills(e.target.value)}
                  />
                </label>
              </div>
              <p className="text-red-500">{error}</p>
              <div className="card-actions justify-center m-2">
                <button className="btn btn-primary" onClick={saveProfile}>
                  Save Profile
                </button>
              </div>
            </div>
          </div>
        </div>
        <UserCard
          user={{ name, profilePictureURL: photoPreview || profilePictureURL, age, gender, about, skills }}
        />
      </div>
      {showToast && (
        <div className="toast toast-top toast-center">
          <div className="alert alert-success">
            <span>Profile saved successfully.</span>
          </div>
        </div>
      )}
    </>
  );
};
export default EditProfile;
