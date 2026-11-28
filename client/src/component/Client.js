import React from "react";
import Avatar from "react-avatar";

function Client({ username }) {
  const avatarUrl = `https://api.dicebear.com/9.x/adventurer-neutral/svg?seed=${encodeURIComponent(
    username
  )}`;

  return (
    <div className="room-member">
      <Avatar
        src={avatarUrl}
        name={username.toString()}
        size="40"
        round="50%"
        className="member-avatar"
      />
      <span className="member-name">{username.toString()}</span>
    </div>
  );
}

export default Client;
