chrome.action.onClicked.addListener(async()=>{
 const url=chrome.runtime.getURL('panel.html');
 const [old]=await chrome.tabs.query({url});
 if(old){await chrome.windows.update(old.windowId,{focused:true});await chrome.tabs.update(old.id,{active:true})}
 else await chrome.tabs.create({url});
});
