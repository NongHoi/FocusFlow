import React from 'react';

export function renderUserAvatar(userObj, sizeClass = 'w-8 h-8', textClass = 'text-xs') {
  const initial = (userObj?.name || userObj?.email || 'B')[0].toUpperCase();
  const bg = userObj?.avatarBg || 'from-teal-500 to-indigo-600';
  return (
    <div
      className={`${sizeClass} relative rounded-full bg-gradient-to-br ${bg} text-white font-bold ${textClass} flex items-center justify-center shrink-0 overflow-hidden shadow-xs`}
    >
      <span>{initial}</span>
      {userObj?.avatarUrl ? (
        <img
          src={userObj.avatarUrl}
          alt={userObj?.name || 'Avatar'}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
    </div>
  );
}

export default function UserAvatar({ user, sizeClass = 'w-8 h-8', textClass = 'text-xs' }) {
  return renderUserAvatar(user, sizeClass, textClass);
}

