import api from "../utils/api";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addConnections } from "../utils/conectionSlice";
import { Link } from "react-router-dom";
import OnlineIndicator from "./OnlineIndicator";

const Connections = () => {
  const connections = useSelector((store) => store.connections);
  const onlineUsers = useSelector((store) => store.presence);
  const unreadByUser = useSelector((store) => store.messageNotifications.byUser);
  const dispatch = useDispatch();
  const fetchConnections = async () => {
    try {
      const res = await api.get("/user/connections");
      // console.log(res) 
      dispatch(addConnections(res.data.urConnections));
    } catch (err) {
      // Handle Error Case
      console.error(err);
    }
  };

  useEffect(() => {
    fetchConnections(); 
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!connections){
    return;
  }

  if (connections.length === 0) return <h1 className="flex justify-center my-10"> No connections found. Try connecting with more developers!</h1>;;

  return (
    <div className="text-center my-10">
      <h1 className="text-bold text-white text-3xl">Connections</h1>

      {connections.map((connection) => {
        const connectedUser = connection.toUserId || connection.fromUserId;
        const { _id } = connection;
        const { name, profilePictureURL, age, gender, about } = connectedUser;

        return (
          <div
            key={_id}
            className="flex m-4 p-4 rounded-lg bg-base-300 w-1/2 mx-auto"
          >
            <div className="relative shrink-0">
              <img
                alt="photo"
                className="w-20 h-20 rounded-full object-cover"
                src={profilePictureURL}
              />
              {onlineUsers.includes(String(connectedUser._id)) && <OnlineIndicator />}
            </div>
            <div className="text-left mx-4 ">
              <h2 className="font-bold text-xl">
                {name}
              </h2>
              {age && gender && <p>{age + ", " + gender}</p>}
              <p>{about}</p>
            </div>
            <Link
              to={`/chat/${connectedUser._id}`}
              state={{ user: connectedUser }}
              className="btn btn-primary ml-auto gap-2"
              aria-label={`Message ${name}`}
            >
              Message
              {unreadByUser[String(connectedUser._id)]?.count > 0 && (
                <span className="badge badge-sm border-0 bg-base-100 text-primary">
                  {unreadByUser[String(connectedUser._id)].count > 99
                    ? "99+"
                    : unreadByUser[String(connectedUser._id)].count}
                </span>
              )}
            </Link>
          </div>
        );
      })}
    </div>
  );
};
export default Connections;
