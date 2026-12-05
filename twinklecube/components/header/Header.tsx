import * as React from 'react';
import { headerWrapper } from "./style.module.css";
import logo from '../../logo-light.svg';
import { Link } from "react-router-dom";

const Header = () => {
    return (
        <div className={headerWrapper} style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '20px' }}>
            <img src={logo} style={{ height: '36px', width: '36px' }} />
            <span style={{ fontSize: '2.5rem', fontFamily: 'Arial, Helvetica, sans-serif' }}>
                <span style={{ fontWeight: 'bold', color: '#c980c9' }}>twinkle</span>
                <span style={{ color: '#999999' }}>cube</span>
            </span>
        </div>
    );
};

export default Header;