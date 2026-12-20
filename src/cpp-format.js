/* MIT. Whitespace-only layout for the studio's generated C++11 templates.
 * This is not a general C++ parser. User-authored source is never reformatted
 * implicitly. Run after all template substitutions, before display/export.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.NESCppFormat=factory();})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const tokenPattern=/(?:^[ \t]*#(?:[^\r\n\\]|\\[^\r\n]|\\\r?\n)*|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:u8|u|U|L)?(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')(?:_[A-Za-z_]\w*)?|(?:0[xX][\da-fA-F]+|0[bB][01]+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)[A-Za-z_0-9]*|[A-Za-z_]\w*|<=>|>>=|<<=|\.\.\.|->\*|::|->|\+\+|--|&&|\|\||==|!=|<=|>=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<|>>|##|\.\*|[^\s])/gm;
function tokens(source){
    const result=[];let end=0;
    for(const match of source.matchAll(tokenPattern)){
        result.push({text:match[0],gap:source.slice(end,match.index)});
        end=match.index+match[0].length;
    }
    return result;
}
const words=s=>/^[A-Za-z_0-9]/.test(s||'');
const control=new Set(['if','for','while','switch','catch']);
const assignment=new Set(['=','+=','-=','*=','/=','%=','&=','|=','^=','<<=','>>=','==','!=','<=','>=','&&','||','?']);
const binary=new Set(['+','-','*','/','%','<','>','|','^']);
const operand=s=>words(s)||/^(?:\)|\]|\+\+|--|'|")/.test(s||'');
const unaryLeft=new Set(['return','case','throw','sizeof','alignof','new','delete']);
function format(source){
    const ts=tokens(source),lines=[],braces=[],paren=[],square=[];
    let line='',depth=0,previous='',inCase=false,caseBody=false,continuation=0,closedControl=false;
    const caseStack=[];
    const indent=()=> '    '.repeat(Math.max(0,depth+(caseBody?1:0)+continuation));
    function flush(){if(line.trim())lines.push(line.trimEnd());line='';}
    function add(s,space=false){if(!line)line=indent();else if(space&&!/\s$/.test(line))line+=' ';line+=s;}
    function blank(){flush();if(lines.length&&lines.at(-1)!=='')lines.push('');}
    function isBlock(i){const prev=ts[i-1]?.text||'';if(prev===')'||prev==='else'||prev==='do'||prev==='try'||prev===';')return true;if(prev==='{'&&braces.at(-1)==='block')return true;
        if(['=','return',',','(','[','{',':'].includes(prev)||braces.at(-1)==='init'&&prev!==')')return false;
        for(let j=i-1;j>=0;j--){const t=ts[j].text;if([';','{','}','=','(',')',','].includes(t))break;if(['namespace','class','struct','enum','union'].includes(t))return true;}
        return prev===']';
    }
    for(let i=0;i<ts.length;i++){
        const {text:t,gap}=ts[i],next=ts[i+1]?.text||'',prev=previous;
        if(closedControl&&t!=='{'&&t!==';'&&(gap.includes('\n')||control.has(t)||line.length>96)){flush();continuation++;}
        closedControl=false;
        if(/^\s*#/.test(t)){flush();lines.push(t.trimStart());previous=t;continue;}
        if(t.startsWith('//')||t.startsWith('/*')){if(gap.includes('\n'))flush();add(t,!!line);if(t.startsWith('//')||t.includes('\n')||ts[i+1]?.gap.includes('\n'))flush();previous=t;continue;}
        if(gap.includes('\n\n')&&!paren.length&&braces.at(-1)!=='init')blank();
        if(t==='{'&&isBlock(i)){
            add('{',!!line);flush();braces.push('block');caseStack.push(caseBody);depth+=1+(caseBody?1:0);caseBody=false;inCase=false;continuation=0;
        }else if(t==='{'){
            add('{',prev==='='||prev==='return'||prev===',');braces.push('init');
            // Preserve row breaks in generated resource arrays/aggregate tables.
            if(ts[i+1]?.gap.includes('\n')){flush();depth++;braces[braces.length-1]='init-multi';}
        }else if(t==='}'){
            const type=braces.pop();if(type==='block'){
                flush();caseBody=caseStack.pop()||false;depth=Math.max(0,depth-1-(caseBody?1:0));continuation=0;add('}');
                if(![';',',',')',']','else','while'].includes(next)) {flush();continuation=0;if(depth<=1&&next&&next!=='}')blank();}
            }else if(type==='init-multi'){flush();depth=Math.max(0,depth-1);add('}');}
            else add('}',false);
        }else if(t==='('){add(t,control.has(prev)||prev===','||prev===';'||assignment.has(prev)||['+','-','*','/','return'].includes(prev));paren.push(prev);}
        else if(t===')'){add(t);closedControl=control.has(paren.pop());}
        else if(t==='['){add(t);square.push(t);}
        else if(t===']'){add(t);square.pop();}
        else if(t===';'){add(t);if(!paren.length&&!square.length&& !String(braces.at(-1)).startsWith('init')){flush();continuation=0;if(depth<=1&&next&&next!=='}'&&next!=='else'&&next!=='case'&&next!=='default'&&ts[i+1]?.gap.includes('\n\n'))blank();}}
        else if(t==='case'||t==='default'){flush();caseBody=false;inCase=true;add(t);}
        else if(t===':'&&inCase){add(':');flush();inCase=false;caseBody=true;}
        else if(t===','){add(',');if(braces.at(-1)==='init-multi'&&ts[i+1]?.gap.includes('\n'))flush();else if(paren.length&&line.length>100)flush();}
        else if(t==='.'||t==='::'||t==='->'||t==='++'||t==='--'){add(t,(!!gap&&!gap.includes('\n')&&t!=='::')||(['++','--'].includes(t)&&[';',')'].includes(prev)));}
        else if(t==='else'){add('else',!!line);}
        else {
            let space=!!line&&(!!gap||prev===','||prev===';'||prev==='}'||prev==='else'||(prev===')'&&words(t))||assignment.has(t)||assignment.has(prev));
            if(binary.has(t)&&operand(prev)&&!unaryLeft.has(prev))space=true;
            if(binary.has(prev)&&operand(ts[i-2]?.text)&&!unaryLeft.has(ts[i-2]?.text))space=true;
            if(t===':'||prev===':')space=true;
            if(['&&','||'].includes(t)&&line.length>96){flush();line=indent()+'    ';add(t);}
            else add(t,space);
        }
        previous=t;
    }
    flush();const output=lines.join('\n').trimEnd()+'\n';
    // Lexical invariant: no identifier, literal, comment, directive or operator may change.
    const after=tokens(output);if(ts.length!==after.length||ts.some((t,i)=>t.text.trimStart()!==after[i].text.trimStart()))throw Error('Generated C++ formatting altered a token');
    return output;
}
return {format,tokens};
});
