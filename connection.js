import mongoose from "mongoose";

const connection = () => {
    try{
        mongoose.connect("mongodb://localhost:27017/ecommerce");
        console.log("Database connected successfully...");
    }
    catch(error){
        console.log("Connection error : ", error);
    }
}
export default connection