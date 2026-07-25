import React from 'react'

type CustomButtonProps = {
  children:React.ReactNode;
  onClick:React.MouseEventHandler<HTMLButtonElement>
  className?: string;
  variant?: 'primary' | 'secondary';
  type?: 'button' | 'submit' | 'reset';
}
const CustomButton = ({children, onClick, className = '', variant = 'primary', type = 'button'} : CustomButtonProps) => {
  return (
    <button onClick={onClick} type={type} className={`${variant === 'secondary' ? 'secondary-btn' : 'primary-btn'} ${className}`.trim()}>{children}</button>
  )
}

export default CustomButton
