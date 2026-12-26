import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Track } from "livekit-client";
import {
  ConnectionStateToast,
  ControlBar,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useTracks,
} from "@livekit/components-react";
import { RxVideo, RxSpeakerLoud } from "react-icons/rx";
import "@livekit/components-styles";
import CallNotes from "../../Components/video/CallNotes";
import "./visit.css";

const url = import.meta.env.VITE_BACKEND_URL;

const Frame = ({ children }) => (
  <div className="bmd-visit min-h-screen bg-forest text-white font-geist flex flex-col p-3 sm:p-5">{children}</div>
);
Frame.propTypes = { children: PropTypes.node };

const TopBar = ({ backTo, title, subtitle }) => (
  <header className="flex items-center justify-between gap-3 px-2 pb-3">
    <div className="min-w-0">
      <p className="font-display text-xl font-bold tracking-tight">bookmydoc</p>
      {title && (
        <p className="text-[14px] text-forest-200 truncate">
          {title}
          {subtitle ? `, ${subtitle}` : ""}
        </p>
      )}
    </div>
    <Link to={backTo} className="h-10 px-4 inline-flex items-center rounded-full bg-forest-800 text-sm font-semibold hover:bg-forest-600">
      Back
    </Link>
  </header>
);
TopBar.propTypes = { backTo: PropTypes.string.isRequired, title: PropTypes.string, subtitle: PropTypes.string };

// Camera preview with camera and mic switches, before joining.
const PreJoin = ({ name, otherName, choices, setChoices, onJoin }) => {
  const [problem, setProblem] = useState("");
  const [stream, setStream] = useState(null);
  const videoEl = useRef(null);

  // Open the camera and microphone the person has switched on, and close
  // them again when the choice changes or they move on to the call.
  useEffect(() => {
    if (!choices.video && !choices.audio) return undefined;
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem("This browser can't use a camera or microphone. Try a recent Chrome, Edge, Firefox or Safari.");
      return undefined;
    }
    let live = true;
    let opened = null;
    navigator.mediaDevices
      .getUserMedia({ video: choices.video, audio: choices.audio })
      .then((s) => {
        if (!live) return s.getTracks().forEach((t) => t.stop());
        opened = s;
        setStream(s);
      })
      .catch(() =>
        live &&
        setProblem("Your browser didn't allow the camera or microphone. Allow them in the browser's site settings, or join with them off.")
      );
    return () => {
      live = false;
      opened?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [choices.video, choices.audio]);

  useEffect(() => {
    if (videoEl.current) videoEl.current.srcObject = stream;
  }, [stream]);

  const showVideo = choices.video && stream?.getVideoTracks().length > 0;

  const toggle = (key) => {
    setProblem("");
    setChoices((c) => ({ ...c, [key]: !c[key] }));
  };

  return (
    <main className="flex-1 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-center max-w-[1100px] w-full mx-auto">
      <div className="relative aspect-video rounded-[28px] bg-forest-800 overflow-hidden flex items-center justify-center">
        {showVideo ? (
          <video ref={videoEl} autoPlay muted playsInline className="h-full w-full object-cover -scale-x-100" data-testid="preview" />
        ) : (
          <span className="text-forest-200">{choices.video ? "Starting your camera…" : "Camera is off"}</span>
        )}
        <span className="absolute left-4 bottom-4 h-8 px-3 inline-flex items-center rounded-full bg-forest/80 text-sm">{name}</span>
      </div>
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Ready to join?</h1>
        <p className="text-[15.5px] text-forest-200">
          Your video visit with {otherName}. Check that your camera and microphone work, then join.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Before joining">
          {[
            ["video", "Camera", RxVideo],
            ["audio", "Microphone", RxSpeakerLoud],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={choices[key]}
              onClick={() => toggle(key)}
              className={`h-11 px-4 inline-flex items-center gap-2 rounded-full text-sm font-semibold ${
                choices[key] ? "bg-white text-forest" : "bg-forest-800 text-forest-200 line-through"
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label} {choices[key] ? "on" : "off"}
            </button>
          ))}
        </div>
        {problem && (
          <p role="alert" className="text-[14px] text-coral-300">
            {problem}
          </p>
        )}
        <button
          type="button"
          onClick={onJoin}
          className="self-start h-12 px-7 rounded-full bg-coral text-white font-semibold hover:bg-coral-600"
        >
          Join visit
        </button>
      </div>
    </main>
  );
};
PreJoin.propTypes = {
  name: PropTypes.string.isRequired,
  otherName: PropTypes.string.isRequired,
  choices: PropTypes.object.isRequired,
  setChoices: PropTypes.func.isRequired,
  onJoin: PropTypes.func.isRequired,
};

// The call: the other person large (or their screen share), you small.
const Stage = ({ otherName, role }) => {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );
  const remote = tracks.filter((t) => !t.participant.isLocal);
  const main = remote.find((t) => t.source === Track.Source.ScreenShare) || remote.find((t) => t.source === Track.Source.Camera);
  const self = tracks.find((t) => t.participant.isLocal && t.source === Track.Source.Camera);
  const otherDemo = role === "doctor" ? "Try as patient" : "Try as doctor";

  return (
    <div className="relative flex-1 min-h-[60vh] rounded-[28px] bg-forest-800 overflow-hidden">
      {main ? (
        <div className="absolute inset-0" data-testid="remote-tile">
          <ParticipantTile trackRef={main} className="h-full w-full" />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center" data-testid="waiting">
          <p className="font-display text-3xl font-bold tracking-tight">Waiting for {otherName} to join</p>
          <p className="max-w-[46ch] text-forest-200">
            In the demo, open BookMyDoc in another tab or browser and choose “{otherDemo}” to join the other side of this visit.
          </p>
        </div>
      )}
      {self && (
        <div
          className="bmd-self absolute right-3 bottom-3 w-[30%] min-w-[104px] max-w-[260px] aspect-[3/4] sm:aspect-video rounded-[20px] overflow-hidden shadow-lg ring-2 ring-forest"
          data-testid="self-tile"
        >
          <ParticipantTile trackRef={self} className="h-full w-full" />
          <span className="absolute left-2 bottom-2 h-6 px-2 inline-flex items-center rounded-full bg-forest/80 text-[12px]">You</span>
        </div>
      )}
    </div>
  );
};
Stage.propTypes = { otherName: PropTypes.string.isRequired, role: PropTypes.string.isRequired };

// A video visit for one appointment. Fetches a join token from the server,
// shows a camera check, then the call.
const VideoVisit = ({ role }) => {
  const { appointmentId } = useParams();
  const token = useSelector((state) => state.auth.token);
  const [join, setJoin] = useState(null);
  const [stage, setStage] = useState("prejoin");
  const [choices, setChoices] = useState({ video: true, audio: true });
  const [callError, setCallError] = useState("");
  const backTo = role === "doctor" ? "/docdash" : "/patient/appointments";

  useEffect(() => {
    let live = true;
    axios
      .post(`${url}/api/visits/${encodeURIComponent(appointmentId)}/join`, null, { headers: { Authorization: token } })
      .then(({ data }) => live && setJoin(data))
      .catch((e) => live && setJoin({ error: e?.response?.data?.error || "Couldn't open this visit. Try again." }));
    return () => {
      live = false;
    };
  }, [appointmentId, token]);

  if (!join) {
    return (
      <Frame>
        <TopBar backTo={backTo} />
        <p className="m-auto text-forest-200">Opening your visit…</p>
      </Frame>
    );
  }

  if (join.error) {
    return (
      <Frame>
        <TopBar backTo={backTo} />
        <div role="alert" className="m-auto max-w-[460px] rounded-[28px] bg-forest-800 p-7 text-center">
          <p className="font-display text-2xl font-bold">Can&apos;t join this visit</p>
          <p className="mt-2 text-forest-200">{join.error}</p>
          <Link to={backTo} className="mt-5 h-11 px-5 inline-flex items-center rounded-full bg-coral font-semibold">
            Back to appointments
          </Link>
        </div>
      </Frame>
    );
  }

  if (stage === "ended") {
    return (
      <Frame>
        <TopBar backTo={backTo} title={`Visit with ${join.otherName}`} />
        <div className="m-auto max-w-[460px] rounded-[28px] bg-forest-800 p-7 text-center">
          <p className="font-display text-3xl font-bold tracking-tight">You left the visit</p>
          {callError && <p className="mt-2 text-coral-300">{callError}</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCallError("");
                setStage("call");
              }}
              className="h-11 px-5 rounded-full bg-coral font-semibold"
            >
              Rejoin
            </button>
            {role === "doctor" && (
              <Link
                to={`/doctor/visit/${encodeURIComponent(appointmentId)}/notes`}
                className="h-11 px-5 inline-flex items-center rounded-full bg-white text-forest font-semibold"
              >
                Write up notes
              </Link>
            )}
            <Link to={backTo} className="h-11 px-5 inline-flex items-center rounded-full bg-forest-600 text-white font-semibold">
              Back to appointments
            </Link>
          </div>
        </div>
      </Frame>
    );
  }

  if (stage === "prejoin") {
    return (
      <Frame>
        <TopBar backTo={backTo} title={`Visit with ${join.otherName}`} />
        <PreJoin
          name={join.name}
          otherName={join.otherName}
          choices={choices}
          setChoices={setChoices}
          onJoin={() => setStage("call")}
        />
      </Frame>
    );
  }

  return (
    <Frame>
      <TopBar backTo={backTo} title={`Visit with ${join.otherName}`} subtitle="in progress" />
      <LiveKitRoom
        serverUrl={join.url}
        token={join.token}
        connect
        video={choices.video}
        audio={choices.audio}
        onDisconnected={() => setStage("ended")}
        onError={(e) => setCallError(e?.message ? `The call ran into a problem: ${e.message}` : "The call ran into a problem.")}
        className="flex-1 flex flex-col gap-3"
        style={{ height: "auto", background: "transparent" }}
      >
        <CallNotes appointmentId={appointmentId} role={role} otherName={join.otherName} />
        <Stage otherName={join.otherName} role={role} />
        <ControlBar variation="verbose" controls={{ microphone: true, camera: true, screenShare: true, chat: false, leave: true }} />
        <RoomAudioRenderer />
        <ConnectionStateToast />
      </LiveKitRoom>
    </Frame>
  );
};

VideoVisit.propTypes = { role: PropTypes.oneOf(["patient", "doctor"]).isRequired };

export default VideoVisit;
