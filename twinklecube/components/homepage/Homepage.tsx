import * as React from "react";
import { homepageWrapper } from "./style.module.css";

const Homepage = () => {
  return (
    <div className={homepageWrapper}>
      <h1>UI Library</h1>
      <h3>react {React.version} | typescript</h3>
    </div>
  );
};

export default Homepage;
