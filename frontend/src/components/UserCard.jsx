import api from "../utils/api";
import { useDispatch } from "react-redux";
import { removeUserFromFeed } from "../utils/feedSlice";

const UserCard = ({ user }) => {
  
  const { _id, name, profilePictureURL, age, gender, about, skills } = user;
  const dispatch = useDispatch();
  const skillList = (Array.isArray(skills) ? skills : [skills || ""])
    .flatMap((skill) => String(skill).split(","))
    .map((skill) => skill.trim())
    .filter(Boolean);

  const handleSendRequest = async (status, userId) => {
    try {
      const res = await api.post(
        "/feed/requests/send/" + status + "/" + userId,
        {}
      );
      dispatch(removeUserFromFeed(userId));
    } catch (err) {}
  };   
  
  return (
    <div className="card bg-base-300 w-96 shadow-xl">
      <figure>
        <img src={profilePictureURL} alt="photo" />
      </figure>
      <div className="card-body">
        <h2 className="card-title">{name}</h2>
        {age && gender && <p>{age + ", " + gender}</p>}
        <p><b>About:</b><br></br>{about}</p>
        {skillList.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold">Skills</h3>
            <ul className="flex flex-wrap gap-2" aria-label="Skills">
              {skillList.map((skill, index) => (
                <li
                  key={`${skill}-${index}`}
                  className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-medium text-primary"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="card-actions justify-center my-4">
          <button
            className="btn btn-primary"
            onClick={() => handleSendRequest("ignored", _id)}
          >
            Ignore
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => handleSendRequest("interested", _id)}
          >
            Interested
          </button>
        </div>
      </div>
    </div>
  );
};
export default UserCard;
