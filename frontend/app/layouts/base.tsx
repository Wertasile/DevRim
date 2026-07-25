import React, { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { googleLogout } from '@react-oauth/google'
import { Bell, Menu, Settings, X } from 'lucide-react';
import { useSession, useUser } from '../context/userContext'
import { authClient } from '~/lib/auth-client';

const API_URL = import.meta.env.VITE_API_URL;

const navigationItems = [
    { label: 'Features', to: '/about' },
    { label: 'Chats', to: '/chats' },
    { label: 'Dashboard', to: '/dashboard' },
]

const base = () => {
  
    const { user, setUser, setIsLoading } = useUser()
    const { setSession } = useSession()

    const [ menu, setMenu ] = useState(false)
    const [ mobileNavOpen, setMobileNavOpen ] = useState(false)

    async function handleLogout() {
        try {
            await fetch(`${API_URL}/logout`, {
                method:'post',
                credentials: 'include'
            })
        } catch (error) {
            console.warn("LOGOUT ERROR", error)
        }
        
        googleLogout();
        setUser(null);
        setMenu(false)
        window.location.href = "/"
    }

    async function getSession () {
        try {
            const session = await authClient.getSession()
            setSession(session.data)
        } catch (error) {
            console.log("error getting session")
        }
    }

    const fetchUser = async () => {
        setIsLoading(true);
        try {
            const user = await fetch(`${API_URL}/me`, {
                method:'get',
                credentials: 'include'
            })

            if (!user.ok) {
                setUser(null);
                return
            }

            const userData = await user.json()
            setUser(userData)
        } catch (error) {
            console.error("Error fetching user:", error);
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    }

    useEffect( () => {
        fetchUser()
        getSession()
    }, [])
    
    return (
        <div className="layout-shell">
            <header className='app-navbar-shell'>
                <div className='app-navbar'>
                    <a href='/' className='app-brand'>
                        <img src="/Images/DevRim_Logo_0.png" width="34" height="34" alt="DevRim logo" />
                        <span>DEVRIM</span>
                    </a>

                    <nav className='app-navbar__links' aria-label="Primary">
                        {navigationItems.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) => `app-navbar__link ${isActive ? 'is-active' : ''}`}
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </nav>

                    <div className='app-navbar__actions'>
                        <button type="button" className='icon-button app-navbar__icon' aria-label='Notifications'>
                            <Bell size={18} />
                        </button>
                        <NavLink to="/settings" className='icon-button app-navbar__icon' aria-label='Settings'>
                            <Settings size={18} />
                        </NavLink>

                        {user ? (
                            <button
                                type="button"
                                onClick={() => setMenu(!menu)}
                                className='app-navbar__avatar'
                                aria-label='Account menu'
                            >
                                <img src={user.picture} width={42} height={42} alt={user.name} />
                            </button>
                        ) : (
                            <NavLink to="/login" className="primary-btn">Login</NavLink>
                        )}

                        <button
                            type="button"
                            className='icon-button app-navbar__menu'
                            aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
                            onClick={() => setMobileNavOpen(!mobileNavOpen)}
                        >
                            {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
                        </button>
                    </div>
                </div>

                {mobileNavOpen && (
                    <div className='app-navbar__mobile'>
                        {navigationItems.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) => `app-navbar__mobile-link ${isActive ? 'is-active' : ''}`}
                                onClick={() => setMobileNavOpen(false)}
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </div>
                )}

                {menu && user && (
                    <div className='app-navbar__menu-panel'>
                        <a className="app-navbar__menu-item" href={`/profile/${user?._id}`}>Profile</a>
                        <a className="app-navbar__menu-item" href="/settings">Settings</a>
                        <a className="app-navbar__menu-item" href="/about">Help</a>
                        <button type="button" className="app-navbar__menu-item" onClick={handleLogout}>Sign Out</button>
                    </div>
                )}
            </header>

            <main className="layout-main">
                <Outlet/>
            </main>

            <footer className='app-footer'>
                <div>
                    <img src="/Images/DevRim_Logo_0.png" width="32" alt="DevRim logo"/>
                    <h2>DEVRIM</h2>
                    <p>A platform for developers to connect and collaborate.</p>
                </div>
                <div className='app-footer__grid'>
                    <div className='flex flex-col gap-2'>
                        <h3>Quick Links</h3>
                        <a href="/">Home</a>
                        <a href="/dashboard">Dashboard</a>
                        <a href="/chats">Chats</a>
                        <a href="/about">About</a>
                        <a href="/about">Help</a>
                    </div>
                    <div className='flex flex-col gap-2'>                       
                        <h3>Contact Us</h3>
                        <a href="emailto:ahmedmharfan@gmail.com" target="_blank">Email Developer(s)</a>
                        <a href="https://github.com/Wertasile" target="_blank">GitHub</a>
                        <a href="https://www.linkedin.com/in/ahmed-mohamed-haniffa-arfan-989267202/" target="_blank">LinkedIn</a>
                        <a href="https://ahmedarfan.netlify.app" target="_blank">Developer's Website</a>
                    </div>
                    
                    <div className='flex flex-col gap-2'>
                        <h3>Policies</h3>
                        <a href="#">Policies</a>
                        <a href="#">Terms of Use</a>
                        <a href="#">Code of Conduct</a>
                        <a href="#">Privacy</a> 
                    </div>
                </div>

            </footer>
        </div>
    )
}

export default base
