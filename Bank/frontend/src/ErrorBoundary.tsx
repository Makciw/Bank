import React from "react";
import ErrorModal from "./ErrorModal";

export default class ErrorBoundary extends React.Component<{children: React.ReactNode},{err: string}>{
  state={err:""};
  static getDerivedStateFromError(error:any){ return {err: String(error?.message||error)}; }
  componentDidCatch(error:any){ console.error("UI crash:", error); }
  render(){
    if(this.state.err){
      return (
        <div style={{fontFamily:"system-ui", padding:16}}>
          <h2>Ошибка интерфейса</h2>
          <p>Произошла ошибка в JavaScript.</p>
          <pre style={{whiteSpace:"pre-wrap"}}>{this.state.err}</pre>
        </div>
      );
    }
    return this.props.children as any;
  }
}
