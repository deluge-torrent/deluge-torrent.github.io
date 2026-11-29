<?php
error_reporting(0);
$host = $_SERVER['REMOTE_ADDR'];
// IPv6 literals must be bracketed for fsockopen.
$target = strpos($host, ':') !== false ? "[$host]" : $host;
if (is_numeric($_GET['port'])){
$i = $_GET['port'];
$fp = fsockopen($target,$i,$errno,$errstr,5);
if($fp){
echo "TCP port " . $i . " open on " . $host . "<br><br>Yay! :-)";
fclose($fp);
}
else{
echo "TCP port " . $i . " closed on " . $host . "\n";
}
flush();
}
?>
