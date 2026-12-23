const fs=require('fs');const f=JSON.parse(fs.readFileSync('.codex-bricks/foundation.json')).params.arguments.parameters;
let css=f.home.css;for(const [a,b] of Object.entries({ink:'#242820',paper:'#f8f6ef',accent:'#f4a488',sage:'#e9ecdf',muted:'#74736c'}))css=css.split('var(--'+a+')').join(b);
css=css.replace(/\.ob-/g,'body.page-id-226 .ob-');
css+=`
body.page-id-226{font-family:Arial,Helvetica,sans-serif;background:#f8f6ef;color:#242820}
body.page-id-226 #brx-header,body.page-id-226 #brx-footer{display:none!important}
body.page-id-226 #brx-content{width:100%;overflow:clip}
body.page-id-226 #brx-content *,body.page-id-226 #brx-content *::before,body.page-id-226 #brx-content *::after{box-sizing:border-box}
body.page-id-226 #brx-content p{font-family:Arial,Helvetica,sans-serif;margin-bottom:0}
body.page-id-226 #brx-content h1,body.page-id-226 #brx-content h2,body.page-id-226 #brx-content h3{font-family:Arial,Helvetica,sans-serif}
body.page-id-226 #brx-content .ob-wrap{width:100%;max-width:1180px;padding-left:28px;padding-right:28px;min-width:0;gap:0}
body.page-id-226 #brx-content .ob-row{width:100%;flex-direction:row;flex-wrap:wrap}
body.page-id-226 #brx-content .ob-nav{width:auto;flex-direction:row;flex-wrap:wrap}
body.page-id-226 #brx-content .ob-header{padding:24px 0;background:#f8f6ef;border-bottom:1px solid #dedbd4}
body.page-id-226 #brx-content .ob-footer{padding:32px 0;background:#f8f6ef;border-top:1px solid #dedbd4}
body.page-id-226 #brx-content .ob-header .ob-brand,body.page-id-226 #brx-content .ob-footer .ob-brand{flex-shrink:0}
body.page-id-226 #brx-content .ob-grid,body.page-id-226 #brx-content .ob-split{width:100%;min-width:0;align-items:stretch}
body.page-id-226 #brx-content .ob-grid>*{min-width:0}
body.page-id-226 #brx-content .ob-logorow{width:100%;justify-content:space-between}
body.page-id-226 #brx-content .ob-card{display:flex;flex-direction:column;align-items:flex-start}
body.page-id-226 #brx-content .ob-card .ob-button{margin-top:auto}
body.page-id-226 #brx-content .ob-cta{width:100%;padding:76px 28px}
body.page-id-226 #brx-content .ob-small{font-size:13px}
body.page-id-226 #brx-content .ob-featured .ob-small{color:#d0d5c7}
body.page-id-226 #brx-content .ob-brand{line-height:1.2}
body.page-id-226 #brx-content a:focus-visible{outline:3px solid #a65134;outline-offset:5px}
@media(max-width:991px){body.page-id-226 #brx-content .ob-h1{font-size:60px;letter-spacing:-3px}body.page-id-226 #brx-content .ob-split{gap:32px}body.page-id-226 #brx-content .ob-card{padding:24px}}
@media(max-width:767px){
body.page-id-226 #brx-content .ob-wrap{padding-left:20px;padding-right:20px}
body.page-id-226 #brx-content .ob-header{padding:18px 0}
body.page-id-226 #brx-content .ob-header .ob-row{gap:16px;flex-wrap:nowrap}
body.page-id-226 #brx-content .ob-nav{gap:10px}
body.page-id-226 #brx-content .ob-nav .ob-menulink{display:none}
body.page-id-226 #brx-content .ob-header .ob-button{font-size:13px;padding:12px 16px;white-space:nowrap}
body.page-id-226 #brx-content .ob-h1{font-size:46px;letter-spacing:-2px;line-height:1.08;margin:20px 0}
body.page-id-226 #brx-content .ob-h2{font-size:34px;letter-spacing:-1.2px;line-height:1.16}
body.page-id-226 #brx-content .ob-label{font-size:10px;letter-spacing:1.5px;line-height:1.7}
body.page-id-226 #brx-content .ob-copy{font-size:16px;line-height:1.65}
body.page-id-226 #brx-content .ob-section{padding:56px 0}
body.page-id-226 #brx-content .ob-hero{padding-top:48px}
body.page-id-226 #brx-content .ob-grid,body.page-id-226 #brx-content .ob-split{grid-template-columns:minmax(0,1fr);gap:18px}
body.page-id-226 #brx-content .ob-dashboard{margin-top:36px;padding:14px;border-radius:12px}
body.page-id-226 #brx-content .ob-apphead{gap:10px}
body.page-id-226 #brx-content .ob-apphead .ob-dot{display:none}
body.page-id-226 #brx-content .ob-board{grid-template-columns:minmax(0,1fr)}
body.page-id-226 #brx-content .ob-board .ob-column:last-child{display:none}
body.page-id-226 #brx-content .ob-actions{width:100%;flex-direction:column;gap:10px}
body.page-id-226 #brx-content .ob-actions .ob-button{width:100%;min-height:48px}
body.page-id-226 #brx-content .ob-logorow{display:grid;grid-template-columns:1fr 1fr;gap:22px 14px;font-size:17px;letter-spacing:-.5px;text-align:center}
body.page-id-226 #brx-content .ob-logos{padding:35px 0}
body.page-id-226 #brx-content .ob-visual{padding:20px;margin-top:16px}
body.page-id-226 #brx-content .ob-cta{padding:46px 22px}
body.page-id-226 #brx-content .ob-footer .ob-row{flex-direction:column;align-items:flex-start;gap:12px}
body.page-id-226 #brx-content .ob-footer .ob-small{font-size:12px;line-height:1.6}
}
@media(max-width:360px){body.page-id-226 #brx-content .ob-h1{font-size:39px}body.page-id-226 #brx-content .ob-brand{font-size:24px}}
`;
css+=`body.page-id-226 #brx-content .ob-card .ob-price{font-size:48px;line-height:1.15;margin:20px 0 8px;color:inherit}body.page-id-226 #brx-content .ob-card .ob-stat{font-size:44px;line-height:1.2;letter-spacing:-2px;margin:20px 0;color:#242820}body.page-id-226 #brx-content .ob-card .ob-label{font-size:11px;letter-spacing:1.5px}@media(max-width:767px){body.page-id-226 #brx-content .ob-h1{font-size:40px;letter-spacing:-1.7px}body.page-id-226 #brx-content .ob-h1 br,body.page-id-226 #brx-content .ob-h2 br{display:none}body.page-id-226 #brx-content .ob-h2{font-size:31px}body.page-id-226 #brx-content .ob-card .ob-price{font-size:42px}}`;
fs.writeFileSync('.codex-bricks/repair.json',JSON.stringify({method:'tools/call',params:{name:'mcp-adapter-execute-ability',arguments:{ability_name:'bricks/batch-update-elements',parameters:{postId:226,updates:[{elementId:'pozza4',settings:{_cssCustom:css}}],returnElements:false}}}}));
