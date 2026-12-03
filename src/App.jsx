import { useEffect, useState } from 'react';
import Onboarding from './Onboarding';
import Chat from './Chat';
import { METHOD, PROFILE, report } from './settings';

// Only the emoji method reads emoji differently per person, so only it needs onboarding.
const NEEDS_PROFILE = METHOD === 'emoji';

export default function App() {
  // Nothing is saved, so refreshing the page starts again from onboarding.
  const [profile, setProfile] = useState(PROFILE);
  const [onboarding, setOnboarding] = useState(NEEDS_PROFILE && !PROFILE);

  function finishOnboarding(newProfile) {
    setProfile(newProfile);
    setOnboarding(false);
    report({ type: 'profile', profile: newProfile });
  }

  return (
    <PhoneFrame>
      {(profile || !NEEDS_PROFILE) && <Chat profile={profile} onEditProfile={() => setOnboarding(true)} />}
      {onboarding && <Onboarding initial={profile} onDone={finishOnboarding} />}
    </PhoneFrame>
  );
}

// Draws an iPhone around the app on a laptop, scaled to fit the window.
// On a real phone, CSS hides the frame and the app goes full screen.
function PhoneFrame({ children }) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () =>
      setScale(Math.min(1, (window.innerHeight - 32) / 880, (window.innerWidth - 32) / 421));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <div className="stage">
      <div className="device" style={{ transform: `scale(${scale})` }}>
        <div className="screen">
          {children}
          <div className="status-bar">
            <span>9:41</span>
            <StatusIcons />
          </div>
          <div className="dynamic-island" />
          <div className="home-indicator" />
        </div>
      </div>
    </div>
  );
}

function StatusIcons() {
  return (
    <svg width="72" height="13" viewBox="0 0 72 13" fill="currentColor">
      {/* signal */}
      <rect x="0" y="8" width="3" height="4" rx="1" />
      <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
      <rect x="10" y="3" width="3" height="9" rx="1" />
      <rect x="15" y="0.5" width="3" height="11.5" rx="1" />
      {/* wifi */}
      <path d="M31 2.5c2.3 0 4.4.9 6 2.4l1.2-1.2A10.3 10.3 0 0 0 31 .8c-2.8 0-5.3 1.1-7.2 2.9L25 4.9c1.6-1.5 3.7-2.4 6-2.4Zm0 3.5c1.4 0 2.6.5 3.6 1.4l1.2-1.2A6.9 6.9 0 0 0 31 4.3c-1.9 0-3.6.7-4.8 1.9l1.2 1.2c1-.9 2.2-1.4 3.6-1.4Zm0 3.4c.5 0 1 .2 1.3.5L31 11.3 29.7 9.9c.3-.3.8-.5 1.3-.5Z" />
      {/* battery */}
      <rect x="44.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity="0.4" />
      <rect x="46" y="2" width="20" height="9" rx="2.5" />
      <path d="M69 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" opacity="0.4" />
    </svg>
  );
}
